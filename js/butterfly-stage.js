/*!
 * butterfly-stage.js — 过场可用性判定与唯一入口
 * window.ButterflyStage(canvas) -> { play, stop, setTime, audit } | null
 * 无 WebGL / Three.js 未加载时返回 null，调用方直接展开正文
 */
(function () {
    'use strict';

    function webglOK() {
        try {
            var cv = document.createElement('canvas');
            var gl =
                cv.getContext('webgl2') ||
                cv.getContext('webgl') ||
                cv.getContext('experimental-webgl');
            if (!gl) return false;
            var lose = gl.getExtension('WEBGL_lose_context');
            if (lose) lose.loseContext();
            return true;
        } catch (e) {
            return false;
        }
    }

    var available =
        typeof window.ButterflyStage3D === 'function' &&
        !!window.THREE &&
        webglOK();

    window.__butterflyEngine = available ? '3d' : 'none';

    window.ButterflyStage = function (canvas) {
        if (!available) return null;
        try {
            var stage = window.ButterflyStage3D(canvas);
            if (stage) return stage;
        } catch (e) {
            // 初始化失败就当作不支持，直接展开
        }
        available = false;
        window.__butterflyEngine = 'none';
        return null;
    };
})();
