(function() {
    'use strict';

    // DOM 引用
    const fileInput = document.getElementById('imageUpload');
    const kInput = document.getElementById('kInput');
    const kRange = document.getElementById('kRange');
    const clusterBtn = document.getElementById('clusterBtn');
    const previewCanvas = document.getElementById('previewCanvas');
    const infoText = document.getElementById('infoText');
    const colorPalette = document.getElementById('colorPalette');
    const sampleBtns = document.querySelectorAll('.sample-btn');
    const barChartBtn = document.getElementById('barChartBtn');
    const pieChartBtn = document.getElementById('pieChartBtn');
    const colorSpaceRadios = document.querySelectorAll('input[name="colorSpace"]');

    // ---- 状态 ----
    let currentImageData = null;
    let currentPixels = null;            // 所有像素 [[r,g,b], ...]
    let currentSampled = null;           // 采样像素
    let currentClusters = null;          // 聚类结果 { centroids, labels, counts }
    let currentGlobalCounts = null;      // 全局每个簇的像素数量 (缓存)
    let currentChartType = 'bar';        // 'bar' | 'pie'
    let currentColorSpace = 'RGB';       // 'RGB' | 'LAB'
    let currentImageSource = null;

    const SAMPLE_SIZE = 3000;

    // 初始化 ECharts
    ChartRenderer.init('chartContainer');

    // ---- K 值联动 ----
    kRange.addEventListener('input', function() {
        kInput.value = this.value;
    });
    kInput.addEventListener('input', function() {
        let val = parseInt(this.value, 10);
        if (isNaN(val)) return;
        if (val < 2) val = 2;
        if (val > 10) val = 10;
        kRange.value = val;
        this.value = val;
    });

    // ---- 颜色空间切换 ----
    colorSpaceRadios.forEach(radio => {
        radio.addEventListener('change', function() {
            if (this.checked) {
                const newSpace = this.value;
                if (newSpace !== currentColorSpace) {
                    currentColorSpace = newSpace;
                    // 如果有图片，自动重新聚类
                    if (currentPixels) {
                        runClustering();
                    }
                }
            }
        });
    });

    // ---- 预设图片 ----
    sampleBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const src = this.dataset.src;
            loadImageFromUrl(src);
        });
    });

    // ---- 上传图片 ----
    fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (!file) return;
        loadImageFromFile(file);
    });

    // ---- 图表切换 ----
    barChartBtn.addEventListener('click', function() {
        if (currentChartType === 'bar') return;
        currentChartType = 'bar';
        barChartBtn.classList.add('active');
        pieChartBtn.classList.remove('active');
        if (currentClusters && currentGlobalCounts) {
            renderChartFromCached();
        }
    });
    pieChartBtn.addEventListener('click', function() {
        if (currentChartType === 'pie') return;
        currentChartType = 'pie';
        pieChartBtn.classList.add('active');
        barChartBtn.classList.remove('active');
        if (currentClusters && currentGlobalCounts) {
            renderChartFromCached();
        }
    });

    // ---- 聚类按钮 ----
    clusterBtn.addEventListener('click', function() {
        if (!currentPixels) {
            alert('请先加载一张图片');
            return;
        }
        runClustering();
    });

    // ---- 从 URL 加载图片 ----
    function loadImageFromUrl(url) {
        infoText.textContent = '加载图片中...';
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function() {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            const imageData = ctx.getImageData(0, 0, img.width, img.height);
            processImageData(imageData, img.width, img.height);
        };
        img.onerror = function() {
            infoText.textContent = '图片加载失败，请检查网络或路径';
            console.error('Failed to load image:', url);
        };
        img.src = url;
    }

    // ---- 从文件加载 ----
    async function loadImageFromFile(file) {
        try {
            infoText.textContent = '加载图片中...';
            const result = await ImageLoader.loadImage(file);
            processImageData(result.imageData, result.width, result.height);
        } catch (err) {
            console.error(err);
            infoText.textContent = '图片加载失败：' + err.message;
        }
    }

    // ---- 处理图像数据 ----
    function processImageData(imageData, width, height) {
        currentImageData = imageData;
        ImageLoader.drawPreview(previewCanvas, currentImageData);
        currentPixels = ImageLoader.extractPixels(currentImageData);
        currentSampled = ImageLoader.samplePixels(currentPixels, SAMPLE_SIZE);
        infoText.textContent = `图片加载成功 (${width}×${height}, 总像素 ${currentPixels.length})`;
        // 自动聚类
        runClustering();
    }

    // ---- 核心聚类 ----
    // ---- 核心聚类 ----
function runClustering() {
    if (!currentSampled || currentSampled.length === 0) {
        alert('没有可用的像素数据');
        return;
    }

    const k = parseInt(kInput.value, 10);
    if (isNaN(k) || k < 2) {
        alert('K 值必须为大于等于 2 的整数');
        return;
    }

    infoText.textContent = `聚类计算中 (${currentColorSpace}空间)...`;
    setTimeout(() => {
        try {
            // 1. 将采样像素转为特征向量 (根据当前颜色空间)
            const features = currentSampled.map(pixel => 
                ColorSpace.toFeature(pixel[0], pixel[1], pixel[2], currentColorSpace)
            );
            const result = KMeans.cluster(features, k);
            currentClusters = result;

            // 2. 统计全局每个簇的像素数量 (并缓存)
            const globalCounts = new Array(k).fill(0);
            const allPixels = currentPixels;
            for (let i = 0; i < allPixels.length; i++) {
                const pixel = allPixels[i];
                const feature = ColorSpace.toFeature(pixel[0], pixel[1], pixel[2], currentColorSpace);
                let minDist = Infinity;
                let assigned = 0;
                for (let c = 0; c < k; c++) {
                    const d = KMeans.euclideanDist(feature, result.centroids[c]);
                    if (d < minDist) {
                        minDist = d;
                        assigned = c;
                    }
                }
                globalCounts[assigned]++;
            }
            currentGlobalCounts = globalCounts;

            // 3. 准备显示数据 (质心转回 RGB)
            const centroidsRGB = result.centroids.map(cent => 
                ColorSpace.fromFeature(cent, currentColorSpace)
            );

            // 4. ★ 按像素数量从大到小排序 ★
            const sortedIndices = globalCounts.map((_, i) => i).sort((a, b) => globalCounts[b] - globalCounts[a]);
            const sortedCentroidsRGB = sortedIndices.map(i => centroidsRGB[i]);
            const sortedCounts = sortedIndices.map(i => globalCounts[i]);

            // 5. 构建图表数据（使用排序后的数据）
            const chartData = sortedCentroidsRGB.map((rgb, idx) => ({
                name: `簇${idx+1}`,
                value: sortedCounts[idx],
                color: rgbToHex(rgb[0], rgb[1], rgb[2])
            }));

            // 6. 渲染图表 (使用当前图表类型)
            ChartRenderer.render(chartData, currentChartType);

            // 7. 渲染色板（传入排序后的数据）
            renderPalette(sortedCentroidsRGB, sortedCounts);

            infoText.textContent = `聚类完成 (K=${k}, ${currentColorSpace}空间)，采样 ${currentSampled.length} 点，总像素 ${currentPixels.length}`;
        } catch (err) {
            console.error(err);
            infoText.textContent = '聚类出错：' + err.message;
            alert('聚类失败，请查看控制台');
        }
    }, 50);
}

   // ---- 从缓存的全局计数渲染图表（用于切换图表类型时，不重新聚类） ----
function renderChartFromCached() {
    if (!currentClusters || !currentGlobalCounts) return;
    const k = currentClusters.centroids.length;
    const centroidsRGB = currentClusters.centroids.map(cent => 
        ColorSpace.fromFeature(cent, currentColorSpace)
    );
    // ★ 按像素数量从大到小排序 ★
    const sortedIndices = currentGlobalCounts.map((_, i) => i).sort((a, b) => currentGlobalCounts[b] - currentGlobalCounts[a]);
    const sortedCentroidsRGB = sortedIndices.map(i => centroidsRGB[i]);
    const sortedCounts = sortedIndices.map(i => currentGlobalCounts[i]);

    const chartData = sortedCentroidsRGB.map((rgb, idx) => ({
        name: `簇${idx+1}`,
        value: sortedCounts[idx],
        color: rgbToHex(rgb[0], rgb[1], rgb[2])
    }));
    ChartRenderer.render(chartData, currentChartType);
}

    // ---- 色板渲染 ----
    function renderPalette(centroidsRGB, counts) {
        colorPalette.innerHTML = '';
        if (!centroidsRGB || centroidsRGB.length === 0) return;
        const total = counts.reduce((a, b) => a + b, 0);
        centroidsRGB.forEach((rgb, idx) => {
            const hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
            const percent = total > 0 ? ((counts[idx] / total) * 100).toFixed(1) : 0;
            const swatch = document.createElement('div');
            swatch.className = 'color-swatch';
            const block = document.createElement('div');
            block.className = 'color-block';
            block.style.backgroundColor = hex;
            swatch.appendChild(block);
            const label = document.createElement('div');
            label.className = 'color-label';
            label.textContent = `簇${idx+1}  ${counts[idx]} (${percent}%)`;
            swatch.appendChild(label);
            colorPalette.appendChild(swatch);
        });
    }

    // ---- 辅助 ----
    function rgbToHex(r, g, b) {
        const toHex = (c) => {
            const hex = Math.round(c).toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        };
        return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }

    // ---- 启动 ----
    infoText.textContent = '请上传图片或点击示例图片';
    // ============================================================
// P3: AI 色彩和谐度评判功能（仅 DeepSeek）
// ============================================================

const apiKeyInput = document.getElementById('apiKeyInput');
const saveKeyBtn = document.getElementById('saveKeyBtn');
const keyStatus = document.getElementById('keyStatus');
const harmonyBtn = document.getElementById('harmonyBtn');
const aiResultBody = document.getElementById('aiResultBody');
const aiTimestamp = document.getElementById('aiTimestamp');

// ---- 加载已保存的 API Key ----
(function loadApiKey() {
    const savedKey = localStorage.getItem('deepseek_api_key');
    if (savedKey) {
        apiKeyInput.value = savedKey;
        keyStatus.textContent = '✅ 已保存';
        keyStatus.className = 'key-status saved';
    }
})();

// ---- 保存 API Key ----
saveKeyBtn.addEventListener('click', function() {
    const key = apiKeyInput.value.trim();
    if (!key) {
        keyStatus.textContent = '⚠️ 请输入 Key';
        keyStatus.className = 'key-status error';
        return;
    }
    localStorage.setItem('deepseek_api_key', key);
    keyStatus.textContent = '✅ 已保存';
    keyStatus.className = 'key-status saved';
    setTimeout(() => {
        keyStatus.textContent = '';
        keyStatus.className = 'key-status';
    }, 3000);
});

//清除浏览器本地储存的api key
document.getElementById('clearKeyBtn').addEventListener('click', function() {
    localStorage.removeItem('deepseek_api_key');
    apiKeyInput.value = '';
    keyStatus.textContent = '🗑️ 已清除';
    keyStatus.className = 'key-status error';
});

// ---- 评判颜色和谐度 ----
harmonyBtn.addEventListener('click', evaluateHarmony);

async function evaluateHarmony() {
    // 1. 检查 API Key
    const apiKey = localStorage.getItem('deepseek_api_key');
    if (!apiKey) {
        aiResultBody.innerHTML = `<p class="placeholder">⚠️ 请先在上方输入并保存 DeepSeek API Key</p>`;
        return;
    }

    // 2. 检查聚类结果
    if (!currentClusters || !currentGlobalCounts) {
        aiResultBody.innerHTML = `<p class="placeholder">⚠️ 请先对图片进行聚类</p>`;
        return;
    }

    // 固定 DeepSeek 配置
    const url = 'https://api.deepseek.com/v1/chat/completions';
    const model = 'deepseek-v4-flash';  // 推荐使用新模型

    // 3. 提取颜色 (Hex)
    const k = currentClusters.centroids.length;
    const centroidsRGB = currentClusters.centroids.map(cent =>
        ColorSpace.fromFeature(cent, currentColorSpace)
    );
    const hexColors = centroidsRGB.map(rgb => rgbToHex(rgb[0], rgb[1], rgb[2]));

    // 4. 构建 Prompt
    const colorList = hexColors.join('、');
    const prompt = `你是一位资深色彩设计专家。请评价以下 K=${k} 种颜色的搭配和谐度。

颜色列表：${colorList}

请按以下结构回答：
1. 总体评价（和谐/较和谐/不和谐）
2. 评分（1-10分）
3. 详细分析（从色彩理论角度，如互补、类似、对比等）
4. 改进建议（如果有不和谐之处）

请用中文回答，简洁专业。`;

    // 5. 显示加载状态
    aiResultBody.innerHTML = `<p style="color: var(--text-secondary);">🤔 AI 正在分析颜色搭配...</p>`;
    aiTimestamp.textContent = new Date().toLocaleString();

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: model,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.6,
                max_tokens: 3000   // 增加到 800 避免截断
            })
        });

        const responseText = await response.text();
        console.log('DeepSeek 原始响应:', responseText);

        if (!response.ok) {
            let errMsg = `HTTP ${response.status}`;
            try {
                const errJson = JSON.parse(responseText);
                errMsg = errJson.error?.message || errMsg;
            } catch (_) {
                errMsg = responseText.substring(0, 200) || errMsg;
            }
            throw new Error(errMsg);
        }

        const data = JSON.parse(responseText);
        const result = data.choices[0].message.content;
        const reasoning = data.choices[0].message.reasoning_content || '';

        // 显示结果（含推理过程）
        let displayHtml = '';
        if (reasoning) {
            displayHtml += `<details style="margin-bottom:12px;">
                <summary style="cursor:pointer;font-weight:600;color:#2563eb;">🧠 推理过程</summary>
                <p style="color:#64748b;font-size:14px;margin-top:8px;padding:8px 12px;background:#f1f5f9;border-radius:6px;">${reasoning.replace(/\n/g, '<br/>')}</p>
            </details>`;
        }
        displayHtml += result.replace(/\n/g, '<br/>');

        // 美化样式
        const goodKeywords = ['和谐', '协调', '统一', '舒适', '优美'];
        const badKeywords = ['不和谐', '冲突', '刺眼', '突兀', '杂乱'];
        let isGood = goodKeywords.some(kw => result.includes(kw));
        let isBad = badKeywords.some(kw => result.includes(kw));
        let className = '';
        if (isGood && !isBad) className = 'harmony-good';
        else if (isBad) className = 'harmony-bad';
        else className = 'harmony-ok';

        aiResultBody.innerHTML = `<div class="${className}">${displayHtml}</div>`;
        aiTimestamp.textContent = `🕐 ${new Date().toLocaleString()}`;

    } catch (error) {
        console.error('AI 评价失败:', error);
        aiResultBody.innerHTML = `<p style="color: #dc2626;">❌ 评价失败：${error.message}</p>`;
    }
}
       
})();  // 注意：这里要确保 app.js 的 IIFE 正确闭合
