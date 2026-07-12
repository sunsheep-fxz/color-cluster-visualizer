// 颜色空间转换模块（支持 RGB 和 LAB）
const ColorSpace = {
    // ---- RGB 与 LAB 互转 ----
    // 将 RGB [0-255] 转为 LAB (L: [0,100], a: [-128,127], b: [-128,127])
    rgbToLab(r, g, b) {
        // 1. RGB -> XYZ (使用 D65 标准)
        let R = r / 255;
        let G = g / 255;
        let B = b / 255;
        // 解码 gamma
        R = R > 0.04045 ? Math.pow((R + 0.055) / 1.055, 2.4) : R / 12.92;
        G = G > 0.04045 ? Math.pow((G + 0.055) / 1.055, 2.4) : G / 12.92;
        B = B > 0.04045 ? Math.pow((B + 0.055) / 1.055, 2.4) : B / 12.92;

        // 矩阵转换到 XYZ (D65)
        const X = R * 0.4124564 + G * 0.3575761 + B * 0.1804375;
        const Y = R * 0.2126729 + G * 0.7151522 + B * 0.0721750;
        const Z = R * 0.0193339 + G * 0.1191920 + B * 0.9503041;

        // 2. XYZ -> LAB
        const refX = 0.95047;
        const refY = 1.00000;
        const refZ = 1.08883;

        let x = X / refX;
        let y = Y / refY;
        let z = Z / refZ;

        const f = (t) => t > 0.008856 ? Math.pow(t, 1/3) : (7.787 * t + 16/116);
        const L = 116 * f(y) - 16;
        const a = 500 * (f(x) - f(y));
        const b_ = 200 * (f(y) - f(z));

        return [L, a, b_];
    },

    // 将 LAB 转回 RGB [0-255]
    labToRgb(L, a, b_) {
        const refX = 0.95047;
        const refY = 1.00000;
        const refZ = 1.08883;

        const f_inv = (t) => {
            const delta = 6/29;
            return t > delta ? Math.pow(t, 3) : 3 * Math.pow(delta, 2) * (t - 4/29);
        };

        const y = (L + 16) / 116;
        const x = y + a / 500;
        const z = y - b_ / 200;

        const X = refX * f_inv(x);
        const Y = refY * f_inv(y);
        const Z = refZ * f_inv(z);

        // XYZ -> RGB (逆矩阵)
        let R = X *  3.2404542 + Y * -1.5371385 + Z * -0.4985314;
        let G = X * -0.9692660 + Y *  1.8760108 + Z *  0.0415560;
        let B = X *  0.0556434 + Y * -0.2040259 + Z *  1.0572252;

        // Gamma 编码
        const gamma = (c) => {
            if (c > 0.0031308) {
                return 1.055 * Math.pow(c, 1/2.4) - 0.055;
            } else {
                return 12.92 * c;
            }
        };
        R = Math.min(1, Math.max(0, gamma(R)));
        G = Math.min(1, Math.max(0, gamma(G)));
        B = Math.min(1, Math.max(0, gamma(B)));

        return [Math.round(R * 255), Math.round(G * 255), Math.round(B * 255)];
    },

    // 将像素转为特征向量（根据 mode）
    toFeature(r, g, b, mode = 'RGB') {
        if (mode === 'LAB') {
            return this.rgbToLab(r, g, b);
        } else {
            return [r, g, b];
        }
    },

    // 从特征向量转回 RGB（用于显示）
    fromFeature(feature, mode = 'RGB') {
        if (mode === 'LAB') {
            const [L, a, b_] = feature;
            return this.labToRgb(L, a, b_);
        } else {
            return feature.map(v => Math.min(255, Math.max(0, Math.round(v))));
        }
    }
};