const KMeans = {
    // 计算欧氏距离 (两个数组)
    euclideanDist(a, b) {
        let sum = 0;
        for (let i = 0; i < a.length; i++) {
            sum += (a[i] - b[i]) ** 2;
        }
        return Math.sqrt(sum);
    },

    // K-means++ 初始化质心
    initCentroids(data, k) {
        const centroids = [];
        // 随机选择第一个质心
        const firstIdx = Math.floor(Math.random() * data.length);
        centroids.push(data[firstIdx].slice());

        for (let c = 1; c < k; c++) {
            // 计算每个点到最近质心的距离平方
            const distSq = data.map(point => {
                let minDist = Infinity;
                for (let cent of centroids) {
                    const d = this.euclideanDist(point, cent);
                    if (d < minDist) minDist = d;
                }
                return minDist * minDist;
            });
            // 加权随机选择下一个质心
            const totalDist = distSq.reduce((a, b) => a + b, 0);
            let rand = Math.random() * totalDist;
            let chosenIdx = 0;
            for (let i = 0; i < distSq.length; i++) {
                rand -= distSq[i];
                if (rand <= 0) {
                    chosenIdx = i;
                    break;
                }
            }
            centroids.push(data[chosenIdx].slice());
        }
        return centroids;
    },

    // 执行 K-means
    cluster(data, k, maxIter = 100, tol = 1e-4) {
        if (data.length === 0) throw new Error('无数据');
        if (k > data.length) k = data.length;

        // 初始化质心
        let centroids = this.initCentroids(data, k);
        let labels = new Array(data.length).fill(0);

        for (let iter = 0; iter < maxIter; iter++) {
            // 分配步骤
            let changed = false;
            for (let i = 0; i < data.length; i++) {
                const point = data[i];
                let minDist = Infinity;
                let assigned = 0;
                for (let c = 0; c < centroids.length; c++) {
                    const d = this.euclideanDist(point, centroids[c]);
                    if (d < minDist) {
                        minDist = d;
                        assigned = c;
                    }
                }
                if (labels[i] !== assigned) {
                    labels[i] = assigned;
                    changed = true;
                }
            }

            // 如果没有分配变化，提前收敛
            if (!changed) break;

            // 更新质心
            const newCentroids = Array.from({ length: k }, () => new Array(data[0].length).fill(0));
            const counts = new Array(k).fill(0);
            for (let i = 0; i < data.length; i++) {
                const label = labels[i];
                const point = data[i];
                for (let j = 0; j < point.length; j++) {
                    newCentroids[label][j] += point[j];
                }
                counts[label]++;
            }
            // 避免除以零
            for (let c = 0; c < k; c++) {
                if (counts[c] > 0) {
                    for (let j = 0; j < newCentroids[c].length; j++) {
                        newCentroids[c][j] /= counts[c];
                    }
                } else {
                    // 如果某个簇没分到点，重新随机初始化
                    const randomIdx = Math.floor(Math.random() * data.length);
                    newCentroids[c] = data[randomIdx].slice();
                }
            }

            // 检查质心变化是否小于 tol
            let maxShift = 0;
            for (let c = 0; c < k; c++) {
                const shift = this.euclideanDist(centroids[c], newCentroids[c]);
                if (shift > maxShift) maxShift = shift;
            }
            centroids = newCentroids;
            if (maxShift < tol) break;
        }

        // 统计每个簇的像素数量（基于分配结果）
        const counts = new Array(k).fill(0);
        for (let i = 0; i < labels.length; i++) {
            counts[labels[i]]++;
        }

        return {
            centroids: centroids,      // 每个簇的质心 (特征向量)
            labels: labels,           // 每个样本的簇标签 (仅对应输入数据)
            counts: counts            // 每个簇的样本数量 (仅对应输入数据)
        };
    }
};