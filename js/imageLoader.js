const ImageLoader = {
    // 加载图片文件，返回 Promise<{ imageData, width, height }>
    loadImage(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    // 绘制到 canvas 获取像素数据
                    const canvas = document.createElement('canvas');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0);
                    const imageData = ctx.getImageData(0, 0, img.width, img.height);
                    resolve({
                        imageData: imageData,
                        width: img.width,
                        height: img.height,
                        canvas: canvas,
                        ctx: ctx
                    });
                };
                img.onerror = reject;
                img.src = e.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    },

    // 将图片绘制到指定 canvas 元素（用于预览）
    drawPreview(canvasElement, imageData) {
        const ctx = canvasElement.getContext('2d');
        canvasElement.width = imageData.width;
        canvasElement.height = imageData.height;
        ctx.putImageData(imageData, 0, 0);
    },

    // 从 imageData 提取 RGB 像素数组（扁平化）
    extractPixels(imageData) {
        const data = imageData.data;
        const pixels = [];
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            // Alpha 忽略
            pixels.push([r, g, b]);
        }
        return pixels;
    },

    // 采样像素（随机采样 n 个）
    samplePixels(pixels, sampleSize) {
        if (pixels.length <= sampleSize) return pixels.slice();
        const sampled = [];
        const total = pixels.length;
        const step = total / sampleSize;
        for (let i = 0; i < sampleSize; i++) {
            const idx = Math.floor(i * step + Math.random() * step);
            sampled.push(pixels[idx % total]);
        }
        return sampled;
    }
};