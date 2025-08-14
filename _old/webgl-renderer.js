class WebGLRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        if (!this.gl) {
            console.warn('WebGL not supported - falling back to Canvas2D');
            this.useCanvas2D = true;
            this.ctx = canvas.getContext('2d');
            return;
        }

        // シェーダーの初期化
        this.initShaders();
        
        // テクスチャキャッシュ
        this.textures = new Map();
        
        // バッファの初期化
        this.initBuffers();
    }

    // シェーダーの初期化
    initShaders() {
        // 頂点シェーダー
        const vsSource = `#version 300 es
            in vec2 aPosition;
            in vec2 aTexCoord;
            
            uniform mat3 uTransform;
            uniform vec2 uResolution;
            
            out vec2 vTexCoord;
            
            void main() {
                vec3 pos = uTransform * vec3(aPosition, 1.0);
                vec2 clipSpace = (pos.xy / uResolution) * 2.0 - 1.0;
                gl_Position = vec4(clipSpace * vec2(1, -1), 0, 1);
                vTexCoord = aTexCoord;
            }
        `;

        // フラグメントシェーダー
        const fsSource = `#version 300 es
            precision highp float;
            
            uniform sampler2D uTexture;
            uniform float uAlpha;
            uniform vec4 uColor;
            uniform bool uUseTexture;
            
            in vec2 vTexCoord;
            out vec4 fragColor;
            
            void main() {
                if (uUseTexture) {
                    vec4 texColor = texture(uTexture, vTexCoord);
                    fragColor = texColor * vec4(1.0, 1.0, 1.0, uAlpha);
                } else {
                    fragColor = uColor * vec4(1.0, 1.0, 1.0, uAlpha);
                }
            }
        `;

        // シェーダープログラムの作成
        const vertexShader = this.compileShader(vsSource, this.gl.VERTEX_SHADER);
        const fragmentShader = this.compileShader(fsSource, this.gl.FRAGMENT_SHADER);
        this.program = this.createProgram(vertexShader, fragmentShader);

        // アトリビュートとユニフォームの位置を取得
        this.attribLocations = {
            position: this.gl.getAttribLocation(this.program, 'aPosition'),
            texCoord: this.gl.getAttribLocation(this.program, 'aTexCoord')
        };

        this.uniformLocations = {
            transform: this.gl.getUniformLocation(this.program, 'uTransform'),
            resolution: this.gl.getUniformLocation(this.program, 'uResolution'),
            texture: this.gl.getUniformLocation(this.program, 'uTexture'),
            alpha: this.gl.getUniformLocation(this.program, 'uAlpha'),
            color: this.gl.getUniformLocation(this.program, 'uColor'),
            useTexture: this.gl.getUniformLocation(this.program, 'uUseTexture')
        };
    }

    // バッファの初期化
    initBuffers() {
        // 頂点バッファ
        this.vertexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vertexBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array([
            -0.5, -0.5,
             0.5, -0.5,
             0.5,  0.5,
            -0.5,  0.5
        ]), this.gl.STATIC_DRAW);

        // テクスチャ座標バッファ
        this.texCoordBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.texCoordBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array([
            0.0, 1.0,
            1.0, 1.0,
            1.0, 0.0,
            0.0, 0.0
        ]), this.gl.STATIC_DRAW);

        // インデックスバッファ
        this.indexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([
            0, 1, 2,
            0, 2, 3
        ]), this.gl.STATIC_DRAW);
    }

    // シェーダーのコンパイル
    compileShader(source, type) {
        const shader = this.gl.createShader(type);
        this.gl.shaderSource(shader, source);
        this.gl.compileShader(shader);

        if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
            console.error('Shader compile error:', this.gl.getShaderInfoLog(shader));
            this.gl.deleteShader(shader);
            return null;
        }

        return shader;
    }

    // シェーダープログラムの作成
    createProgram(vertexShader, fragmentShader) {
        const program = this.gl.createProgram();
        this.gl.attachShader(program, vertexShader);
        this.gl.attachShader(program, fragmentShader);
        this.gl.linkProgram(program);

        if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
            console.error('Program link error:', this.gl.getProgramInfoLog(program));
            return null;
        }

        return program;
    }

    // テクスチャの読み込み
    loadTexture(image) {
        if (this.textures.has(image.src)) {
            return this.textures.get(image.src);
        }

        const texture = this.gl.createTexture();
        this.gl.bindTexture(this.gl.TEXTURE_2D, texture);

        // テクスチャパラメータの設定
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);

        // テクスチャデータの転送
        this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, image);

        this.textures.set(image.src, texture);
        return texture;
    }

    // スプライトの描画
    drawSprite(texture, x, y, width, height, rotation = 0, alpha = 1.0, color = [1, 1, 1, 1]) {
        this.gl.useProgram(this.program);

        // 変換行列の計算
        const transform = new Float32Array([
            Math.cos(rotation) * width, -Math.sin(rotation) * width, 0,
            Math.sin(rotation) * height, Math.cos(rotation) * height, 0,
            x, y, 1
        ]);

        // ユニフォームの設定
        this.gl.uniformMatrix3fv(this.uniformLocations.transform, false, transform);
        this.gl.uniform2f(this.uniformLocations.resolution, this.canvas.width, this.canvas.height);
        this.gl.uniform1f(this.uniformLocations.alpha, alpha);
        this.gl.uniform4fv(this.uniformLocations.color, color);
        this.gl.uniform1i(this.uniformLocations.useTexture, texture ? 1 : 0);

        // テクスチャの設定
        if (texture) {
            this.gl.activeTexture(this.gl.TEXTURE0);
            this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
            this.gl.uniform1i(this.uniformLocations.texture, 0);
        }

        // 頂点属性の設定
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vertexBuffer);
        this.gl.enableVertexAttribArray(this.attribLocations.position);
        this.gl.vertexAttribPointer(this.attribLocations.position, 2, this.gl.FLOAT, false, 0, 0);

        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.texCoordBuffer);
        this.gl.enableVertexAttribArray(this.attribLocations.texCoord);
        this.gl.vertexAttribPointer(this.attribLocations.texCoord, 2, this.gl.FLOAT, false, 0, 0);

        // インデックスバッファの設定と描画
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        this.gl.drawElements(this.gl.TRIANGLES, 6, this.gl.UNSIGNED_SHORT, 0);
    }

    // 画面のクリア
    clear(color = [0, 0, 0, 1]) {
        if (this.useCanvas2D) {
            this.ctx.fillStyle = `rgba(${color[0] * 255}, ${color[1] * 255}, ${color[2] * 255}, ${color[3]})`;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            return;
        }
        this.gl.clearColor(...color);
        this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    }

    drawSprite(texture, x, y, width, height, rotation = 0, alpha = 1.0, color = [1, 1, 1, 1]) {
        if (this.useCanvas2D) {
            this.ctx.save();
            this.ctx.globalAlpha = alpha;
            this.ctx.translate(x, y);
            this.ctx.rotate(rotation);
            this.ctx.drawImage(texture, -width / 2, -height / 2, width, height);
            this.ctx.restore();
            return;
        }

        this.gl.useProgram(this.program);

        // 変換行列の計算
        const transform = new Float32Array([
            Math.cos(rotation) * width, -Math.sin(rotation) * width, 0,
            Math.sin(rotation) * height, Math.cos(rotation) * height, 0,
            x, y, 1
        ]);

        // ユニフォームの設定
        this.gl.uniformMatrix3fv(this.uniformLocations.transform, false, transform);
        this.gl.uniform2f(this.uniformLocations.resolution, this.canvas.width, this.canvas.height);
        this.gl.uniform1f(this.uniformLocations.alpha, alpha);
        this.gl.uniform4fv(this.uniformLocations.color, color);
        this.gl.uniform1i(this.uniformLocations.useTexture, texture ? 1 : 0);

        // テクスチャの設定
        if (texture) {
            this.gl.activeTexture(this.gl.TEXTURE0);
            this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
            this.gl.uniform1i(this.uniformLocations.texture, 0);
        }

        // 頂点属性の設定
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vertexBuffer);
        this.gl.enableVertexAttribArray(this.attribLocations.position);
        this.gl.vertexAttribPointer(this.attribLocations.position, 2, this.gl.FLOAT, false, 0, 0);

        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.texCoordBuffer);
        this.gl.enableVertexAttribArray(this.attribLocations.texCoord);
        this.gl.vertexAttribPointer(this.attribLocations.texCoord, 2, this.gl.FLOAT, false, 0, 0);

        // インデックスバッファの設定と描画
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        this.gl.drawElements(this.gl.TRIANGLES, 6, this.gl.UNSIGNED_SHORT, 0);
    }
} 