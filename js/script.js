// Black Hole Experience - Three.js Implementation

// --- Shaders ---

// Gravitational Lensing / Distortion Shader
const LensingShader = {
    uniforms: {
        "tDiffuse": { value: null },
        "uBlackHolePosition": { value: new THREE.Vector2(0.5, 0.5) }, // Screen space position
        "uStrength": { value: 0.0 }, // Distortion strength
        "uResolution": { value: new THREE.Vector2(1, 1) },
        "uTime": { value: 0.0 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uBlackHolePosition;
        uniform float uStrength;
        uniform vec2 uResolution;
        varying vec2 vUv;

        void main() {
            vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
            vec2 uv = vUv;
            vec2 center = uBlackHolePosition;
            
            vec2 dir = uv - center;
            float dist = length(dir * aspect);

            // Schwarzschild Radius approximation
            float rs = 0.15 * uStrength; 
            
            // Event Horizon (The "Void")
            if (dist < rs) {
                gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
                return;
            }

            // Gravitational Lensing (Bending Light)
            // Einstein ring radius ~ sqrt(4GM/c^2 * D_LS/D_S * D_L) -> Simplified to proportional to sqrt(rs)
            // Distortion decreases with distance squared
            float distortion = (rs * rs * 2.0) / (dist * 1.5); 
            
            vec2 newUv = uv - dir * distortion;

            // Sample Background with distortion
            vec4 color = texture2D(tDiffuse, newUv);
            
            // --- "Real" Black Hole Features ---

            // 1. Photon Ring (Bright thin ring just outside Event Horizon)
            // 2. Accretion Disk (Glow)

            float distFromHorizon = dist - rs;
            
            // Photon Ring: Very sharp, bright, just outside horizon
            float photonRing = exp(-distFromHorizon * 100.0) * 2.0;
            
            // Accretion Disk / Corona: Softer glow, beautiful orange/blue gradient
            float diskGlow = 0.03 / (distFromHorizon + 0.01);
            diskGlow *= smoothstep(0.0, 1.5, uStrength); // Fade with strength
            
            vec3 accretionColor = vec3(1.0, 0.7, 0.3); // Interstellar Orange
            vec3 photonColor = vec3(0.5, 0.8, 1.0);    // Blue-ish Photon Ring
            
            vec3 finalGlow = (accretionColor * diskGlow) + (photonColor * photonRing);
            
            // Mix: Background + Glow
            gl_FragColor = color + vec4(finalGlow, 1.0);
        }
    `
};

// --- Main Application ---

class BlackHoleApp {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.width = window.innerWidth;
        this.height = window.innerHeight;

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, this.width / this.height, 0.1, 1000);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(this.width, this.height);
        this.container.appendChild(this.renderer.domElement);

        this.mouse = new THREE.Vector2();
        this.raycaster = new THREE.Raycaster();
        this.blackHoles = [];

        this.init();
    }

    init() {
        this.camera.position.z = 5;

        // Background: Stars and Nebula
        this.createStarfield();
        this.createNebula();
        this.createWarpStars();
        this.createShockwave();
        this.createSingularityPoint();
        this.createAccretionDisk();

        // Post Processing Setup
        this.composer = new THREE.EffectComposer(this.renderer);
        this.renderPass = new THREE.RenderPass(this.scene, this.camera);
        this.composer.addPass(this.renderPass);

        // Lensing Pass
        this.lensingPass = new THREE.ShaderPass(LensingShader);
        this.lensingPass.uniforms["uResolution"].value.set(this.width, this.height);
        this.composer.addPass(this.lensingPass);

        // Events
        window.addEventListener('resize', this.onResize.bind(this));
        document.addEventListener('mousemove', this.onMouseMove.bind(this));
        document.addEventListener('click', this.onClick.bind(this));

        // Navigation Events
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                this.navigate(e.target.dataset.target);
            });
        });

        document.getElementById('close-overlay').addEventListener('click', () => {
            this.closeOverlay();
        });

        // Start Animation Loop
        this.animate();

        // Intro Animation
        this.introAnimation();
    }

    createStarTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const ctx = canvas.getContext('2d');

        const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 32, 32);

        return new THREE.CanvasTexture(canvas);
    }

    createAccretionDiskTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        const centerX = 256;
        const centerY = 256;

        // Base Glow
        const gradient = ctx.createRadialGradient(centerX, centerY, 50, centerX, centerY, 256);
        gradient.addColorStop(0, 'rgba(255, 200, 100, 0)'); // Inner transparent hole
        gradient.addColorStop(0.2, 'rgba(255, 150, 50, 1)'); // Bright Orange Core
        gradient.addColorStop(0.4, 'rgba(255, 100, 0, 0.8)'); // Deep Orange Body
        gradient.addColorStop(0.6, 'rgba(200, 50, 0, 0.4)'); // Reddish Fade
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)'); // Outer transparent

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 512, 512);

        // Add Swirls/Streaks
        ctx.save();
        ctx.translate(centerX, centerY);
        for (let i = 0; i < 100; i++) {
            ctx.rotate((Math.PI * 2) / 100);
            ctx.beginPath();
            ctx.moveTo(100, 0); // Start outside inner hole
            ctx.lineTo(250, 0); // Extend outward
            ctx.lineWidth = Math.random() * 2 + 1;
            ctx.strokeStyle = `rgba(255, 200, 150, ${Math.random() * 0.3})`;
            ctx.stroke();
        }
        ctx.restore();

        return new THREE.CanvasTexture(canvas);
    }

    createAccretionDisk() {
        const geometry = new THREE.RingGeometry(0.3, 1.5, 64);
        const material = new THREE.MeshBasicMaterial({
            map: this.createAccretionDiskTexture(),
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this.accretionDisk = new THREE.Mesh(geometry, material);
        this.accretionDisk.rotation.x = Math.PI / 2; // Lie flat initially
        this.accretionDisk.visible = false;
        this.scene.add(this.accretionDisk);
    }

    createStarfield() {
        const geometry = new THREE.BufferGeometry();
        const count = 30000;
        const positions = new Float32Array(count * 3);
        const sizes = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 50;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 50;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 50;
            sizes[i] = Math.random() * 0.1;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

        const material = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.1, // Even smaller for higher density
            map: this.createStarTexture(), // Circular Texture
            transparent: true,
            opacity: 0.8,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.stars = new THREE.Points(geometry, material);
        this.scene.add(this.stars);
    }

    createShockwave() {
        const geometry = new THREE.RingGeometry(0.1, 0.5, 64);
        const material = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        });
        this.shockwave = new THREE.Mesh(geometry, material);
        this.shockwave.visible = false;
        this.scene.add(this.shockwave);
    }

    createSingularityPoint() {
        const geometry = new THREE.SphereGeometry(0.1, 32, 32);
        const material = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 1
        });
        this.singularityPoint = new THREE.Mesh(geometry, material);
        this.singularityPoint.visible = false;
        this.scene.add(this.singularityPoint);
    }

    createNebula() {
        const particleCount = 1500;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const sizes = new Float32Array(particleCount);

        const colorPalette = [
            new THREE.Color(0x1a0b2e), // Dark Purple
            new THREE.Color(0x4a0e4e), // Deep Magenta
            new THREE.Color(0x0b2e4a), // Dark Blue
            new THREE.Color(0x000000)  // Void
        ];

        for (let i = 0; i < particleCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = Math.random() * 20 + 2;
            const spread = Math.random() * 5;

            positions[i * 3] = Math.cos(angle) * radius + (Math.random() - 0.5) * spread;
            positions[i * 3 + 1] = (Math.random() - 0.5) * spread * 0.5;
            positions[i * 3 + 2] = Math.sin(angle) * radius + (Math.random() - 0.5) * spread;

            const color = colorPalette[Math.floor(Math.random() * colorPalette.length)];
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;

            sizes[i] = Math.random() * 10 + 5;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

        const texture = this.createCloudTexture();

        const material = new THREE.PointsMaterial({
            size: 1,
            map: texture,
            transparent: true,
            opacity: 0.3,
            vertexColors: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.nebula = new THREE.Points(geometry, material);
        this.scene.add(this.nebula);
    }

    createCloudTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const context = canvas.getContext('2d');

        const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.8)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.2)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        context.fillStyle = gradient;
        context.fillRect(0, 0, 128, 128);

        const texture = new THREE.CanvasTexture(canvas);
        return texture;
    }

    createWarpStars() {
        const count = 1000;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 6); // 2 points per line

        for (let i = 0; i < count; i++) {
            const x = (Math.random() - 0.5) * 100;
            const y = (Math.random() - 0.5) * 100;
            const z = (Math.random() - 0.5) * 100;

            // Point 1
            positions[i * 6] = x;
            positions[i * 6 + 1] = y;
            positions[i * 6 + 2] = z;

            // Point 2 (trailing)
            positions[i * 6 + 3] = x;
            positions[i * 6 + 4] = y;
            positions[i * 6 + 5] = z - 2;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const material = new THREE.LineBasicMaterial({
            color: 0x00f3ff,
            transparent: true,
            opacity: 0.8,
            linewidth: 1
        });

        this.warpStars = new THREE.LineSegments(geometry, material);
        this.warpStars.visible = false;
        this.scene.add(this.warpStars);
    }

    introAnimation() {
        gsap.from(this.camera.position, {
            z: 20,
            duration: 3,
            ease: "power2.out"
        });

        // Initial Black Hole Fade In
        gsap.to(this.lensingPass.uniforms["uStrength"], {
            value: 1.0,
            duration: 2,
            delay: 0.5
        });
    }

    onClick(event) {
        if (event.target.closest('.nav-item, #close-overlay, #content-overlay')) return;

        const x = event.clientX / window.innerWidth;
        const y = 1.0 - (event.clientY / window.innerHeight);

        this.createGravityWell(event.clientX, event.clientY);

        gsap.to(this.lensingPass.uniforms["uBlackHolePosition"].value, {
            x: x,
            y: y,
            duration: 0.5,
            ease: "power2.out"
        });

        this.lensingPass.uniforms["uStrength"].value = 0.0;
        gsap.to(this.lensingPass.uniforms["uStrength"], {
            value: 1.5,
            duration: 0.5,
            yoyo: true,
            repeat: 1,
            ease: "power2.inOut"
        });
    }

    createGravityWell(screenX, screenY) {
        this.mouse.x = (screenX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(screenY / window.innerHeight) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const target = new THREE.Vector3();
        this.raycaster.ray.at(10, target);

        this.gravityTarget = target;
        this.gravityStrength = 1.0;

        gsap.to(this, {
            gravityStrength: 0,
            duration: 3,
            ease: "power2.in"
        });
    }

    navigate(section) {
        if (this.isWarping) return;
        this.isWarping = true;

        this.closeOverlay();

        // 1. Engage Warp
        gsap.to(this.lensingPass.uniforms["uStrength"], { value: 0, duration: 0.3 });
        gsap.to(this.stars.material, { opacity: 0, duration: 0.3 });
        if (this.nebula) gsap.to(this.nebula.material, { opacity: 0, duration: 0.3 });

        // Hide Black Hole components completely
        if (this.accretionDisk) {
            gsap.to(this.accretionDisk.material, {
                opacity: 0,
                duration: 0.3,
                onComplete: () => { this.accretionDisk.visible = false; }
            });
        }
        if (this.singularityPoint) this.singularityPoint.visible = false;

        // Camera FOV warp effect
        gsap.to(this.camera, {
            fov: 160,
            duration: 0.5,
            ease: "power2.in"
        });

        // 2. Travel Time (Hold the warp) - longer journey
        setTimeout(() => {
            // 3. Arrive
            this.isWarping = false;

            // Reset Camera
            this.camera.fov = 75;
            this.camera.updateProjectionMatrix();

            // Reveal new section content
            this.showContent(section);

            // Fade environment back in 
            gsap.to(this.stars.material, { opacity: 0.8, duration: 0.8 });
            if (this.nebula) {
                this.nebula.material.opacity = 0;
                gsap.to(this.nebula.material, { opacity: 0.3, duration: 0.8 });
            }

            // Reveal Black Hole (The "Arrival")
            this.lensingPass.uniforms["uStrength"].value = 0;
            this.lensingPass.uniforms["uBlackHolePosition"].value.set(0.5, 0.5);

            // Accretion Disk Fade In
            if (this.accretionDisk) {
                this.accretionDisk.visible = true;
                this.accretionDisk.scale.set(3, 3, 3);
                this.accretionDisk.material.opacity = 0;
                gsap.to(this.accretionDisk.material, { opacity: 0.8, duration: 1.5, delay: 0.5 });
            }

            // Massive Impact
            gsap.to(this.lensingPass.uniforms["uStrength"], {
                value: 4.0, // Huge distortion
                duration: 2.0,
                ease: "power2.out",
                delay: 1.5 // Wait for details to load
            });

        }, 1000); // 1s warp (Half Time)
    }

    showContent(section) {
        const overlay = document.getElementById('content-overlay');
        const title = document.getElementById('section-title');
        const body = document.getElementById('section-body');
        const contentContainer = document.querySelector('.content-text');

        // Reset layout classes
        contentContainer.classList.remove('wide');

        const contentMap = {
            'about': {
                title: 'Data Scientist & Artist',
                body: `
                    <div class="info-card">
                        <h3>About Me</h3>
                        <p>I am a motivated and analytical B.Tech Data Science student at Dev Bhoomi Uttarakhand University in my third year. As a Data Science undergraduate and an AI and Machine Learning enthusiast, I have a strong foundation in Python, Machine Learning, and Data Analytics. I am a collaborative team player with hackathon exposure, including being a 2nd Runner-Up at a National-Level Tech Hackathon.</p>
                        <br>
                        <p>In addition to my technical expertise, I am a passionate artist. I create unique art and designs that reflect my creativity and strong attention to detail. My background includes numerous achievements in arts, literature, and sports competitions, which have helped me build a mindset focused on teamwork and resilience.</p>
                    </div>
                `
            },
            'projects': {
                title: 'Project Singularities',
                body: `
                    <div class="content-grid">
                        <div class="info-card">
                            <h3>AI-Powered Diet Recommendation</h3>
                            <span class="date">01/2025 – 02/2025</span>
                            <p>Designed an individual system using Python and Machine Learning to recommend personalized diet plans based on user goals such as weight loss, weight gain, and balanced diets.</p>
                        </div>
                        <div class="info-card">
                            <h3>Disease Prediction System</h3>
                            <span class="date">04/2025</span>
                            <p>Developed supervised models using TensorFlow to predict lung disease and cancer risk. Performed data preprocessing, feature engineering, and model evaluation to classify patient risk levels.</p>
                        </div>
                        <div class="info-card">
                            <h3>Smart Expense Tracking</h3>
                            <span class="date">11/2025 – 01/2026</span>
                            <p>built an intelligent expense tracking system that analyzes user spending patterns. Implemented automatic expense categorization and predictive insights for budget optimization.</p>
                        </div>
                    </div>
                `
            },
            'contact': {
                title: 'Signal Transmission',
                body: `
                    <div class="info-card">
                        <h3>Contact Coordinates</h3>
                        <ul style="margin-top: 1rem;">
                            <li><strong>Email:</strong> <a href="mailto:dukefranklin003@gmail.com">dukefranklin003@gmail.com</a></li>
                            <li><strong>Phone:</strong> 7900754793</li>
                            <li><strong>Location:</strong> DEHRADUN</li>
                            <li><strong>Website:</strong> <a href="https://rangdrishti.odoo.com" target="_blank">rangdrishti.odoo.com</a></li>
                            <li><strong>GitHub:</strong> <a href="https://github.com/dukefranklin003" target="_blank">github.com/dukefranklin003</a></li>
                        </ul>
                    </div>
                `
            }
        };

        const content = contentMap[section];
        if (content) {
            title.innerText = content.title;
            body.innerHTML = content.body;

            if (section === 'projects') {
                contentContainer.classList.add('wide');
            }

            overlay.classList.remove('hidden');
            setTimeout(() => overlay.classList.add('visible'), 50);
        }
    }

    closeOverlay() {
        const overlay = document.getElementById('content-overlay');
        overlay.classList.remove('visible');
        setTimeout(() => overlay.classList.add('hidden'), 500);

        // Reset Black Hole to "Idle" state so it's visible as an object again
        gsap.to(this.lensingPass.uniforms["uStrength"], {
            value: 1.0,
            duration: 2.0,
            ease: "power2.inOut"
        });

        // Reset Camera
        gsap.to(this.camera, {
            fov: 75,
            duration: 1.5,
            ease: "power2.inOut",
            onUpdate: () => this.camera.updateProjectionMatrix()
        });

        // Center Black Hole
        gsap.to(this.lensingPass.uniforms["uBlackHolePosition"].value, {
            x: 0.5,
            y: 0.5,
            duration: 1.5,
            ease: "power2.out"
        });
    }

    onMouseMove(event) {
        const x = (event.clientX / this.width) * 2 - 1;
        const y = -(event.clientY / this.height) * 2 + 1;

        gsap.to(this.camera.rotation, {
            x: y * 0.05,
            y: -x * 0.05,
            duration: 1
        });
    }

    onResize() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.camera.aspect = this.width / this.height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(this.width, this.height);
        this.lensingPass.uniforms["uResolution"].value.set(this.width, this.height);
    }

    animate() {
        requestAnimationFrame(this.animate.bind(this));

        const time = performance.now() * 0.001;
        this.lensingPass.uniforms["uTime"].value = time;

        // Particle Physics (Gravity)
        const positions = this.stars.geometry.attributes.position.array;

        this.stars.rotation.z += 0.0005;
        if (this.nebula) {
            this.nebula.rotation.y += 0.0002;
            this.nebula.rotation.z += 0.0001;
        }

        if (this.gravityStrength > 0.05 && this.gravityTarget) {
            for (let i = 0; i < positions.length; i += 3) {
                const px = positions[i];
                const py = positions[i + 1];
                const pz = positions[i + 2];

                const dx = this.gravityTarget.x - px;
                const dy = this.gravityTarget.y - py;
                const dz = this.gravityTarget.z - pz;

                const distSq = dx * dx + dy * dy + dz * dz;
                const force = (this.gravityStrength * 0.5) / (distSq + 0.1);

                positions[i] += dx * force;
                positions[i + 1] += dy * force;
                positions[i + 2] += dz * force;
            }
            this.stars.geometry.attributes.position.needsUpdate = true;
        }

        // Rotate Accretion Disk (if visible)
        if (this.accretionDisk && this.accretionDisk.visible) {
            this.accretionDisk.rotation.z -= 0.05; // Spin
        }

        // Warp Animation logic
        if (this.isWarping && this.warpStars) {
            const warpPositions = this.warpStars.geometry.attributes.position.array;
            for (let i = 0; i < warpPositions.length; i += 6) {
                // Line segment: start (i) and end (i+3)
                // Move them towards camera (z+)
                warpPositions[i + 2] += 2; // Z start
                warpPositions[i + 5] += 2; // Z end

                // Reset if they pass camera (+20 z for safety)
                if (warpPositions[i + 2] > 20) {
                    const x = (Math.random() - 0.5) * 100;
                    const y = (Math.random() - 0.5) * 100;
                    const z = -100;

                    warpPositions[i] = x;
                    warpPositions[i + 1] = y;
                    warpPositions[i + 2] = z;

                    warpPositions[i + 3] = x;
                    warpPositions[i + 4] = y;
                    warpPositions[i + 5] = z - 10; // Trail length
                }
            }
            this.warpStars.geometry.attributes.position.needsUpdate = true;
            this.warpStars.visible = true;
        } else {
            if (this.warpStars) this.warpStars.visible = false;
        }

        this.composer.render();
    }

    collapseUniverse(idleManager) {
        console.log("Singularity collapse initiated...");

        // 1. Collapse the UI
        gsap.to(['.glass-nav', '.hero-content', '#content-overlay'], {
            opacity: 0,
            duration: 2,
            pointerEvents: 'none'
        });

        // 2. Implode Stars (Suck into center)
        // Tween the scale of the star system
        gsap.to(this.stars.scale, {
            x: 0, y: 0, z: 0,
            duration: 2.5,
            ease: "power2.in"
        });
        if (this.nebula) {
            gsap.to(this.nebula.scale, { x: 0, y: 0, z: 0, duration: 2.5, ease: "power2.in" });
        }

        // 3. Maximum Distortion & Singularity Appearance
        gsap.to(this.lensingPass.uniforms["uStrength"], {
            value: 20.0,
            duration: 2.5,
            ease: "expo.in",
            onComplete: () => {
                this.singularityPoint.visible = true;
                this.singularityPoint.scale.set(1, 1, 1);

                // Show Accretion Disk
                this.accretionDisk.visible = true;
                this.accretionDisk.scale.set(0.1, 0.1, 0.1);
                this.accretionDisk.material.opacity = 0;
                this.accretionDisk.rotation.x = Math.PI / 3; // Tilted View like Gargantua

                gsap.to(this.accretionDisk.scale, { x: 3, y: 3, z: 3, duration: 1.5, ease: "power2.out" });
                gsap.to(this.accretionDisk.material, { opacity: 1, duration: 1.0 });

                idleManager.restartOverlay.classList.add('visible');
            }
        });
    }

    igniteBigBang() {
        // 1. Reset Scales (Hidden)
        this.stars.scale.set(0.1, 0.1, 0.1);
        if (this.nebula) this.nebula.scale.set(0.1, 0.1, 0.1);

        // 2. Accretion Disk Explosion
        if (this.accretionDisk) {
            gsap.to(this.accretionDisk.scale, {
                x: 50, y: 50, z: 50,
                duration: 1.0,
                ease: "expo.in"
            });
            gsap.to(this.accretionDisk.material, {
                opacity: 0,
                duration: 0.5,
                delay: 0.2
            });
        }

        // 2. Singularity Explosion (The "Blast")
        this.singularityPoint.visible = true;
        gsap.to(this.singularityPoint.scale, {
            x: 300, y: 300, z: 300,
            duration: 0.8,
            ease: "expo.in",
            onComplete: () => { this.singularityPoint.visible = false; }
        });

        // 3. Shockwave
        this.shockwave.visible = true;
        this.shockwave.scale.set(1, 1, 1);
        this.shockwave.material.opacity = 1;

        gsap.to(this.shockwave.scale, {
            x: 100, y: 100, z: 1,
            duration: 1.0,
            delay: 0.1,
            ease: "expo.out"
        });
        gsap.to(this.shockwave.material, {
            opacity: 0,
            duration: 0.5,
            delay: 0.6
        });

        // 4. Particles Explode Outward ("Scatter Everywhere")
        gsap.to(this.stars.scale, {
            x: 50, y: 50, z: 50, // Massive expansion
            duration: 2.0,
            delay: 0.1,
            ease: "power4.out" // Explosive force, no bounce
        });

        // Add random rotation for chaos
        gsap.to(this.stars.rotation, {
            x: Math.random() * Math.PI,
            y: Math.random() * Math.PI,
            duration: 2.0,
            delay: 0.1,
            ease: "power4.out"
        });

        if (this.nebula) {
            gsap.to(this.nebula.scale, {
                x: 50, y: 50, z: 50,
                duration: 2.0,
                delay: 0.1,
                ease: "power4.out"
            });
        }

        // 5. White Flash (Synced with Singularity Expansion)
        gsap.to('#big-bang-flash', {
            opacity: 1,
            duration: 0.5,
            delay: 0.4,
            yoyo: true,
            repeat: 1,
            onComplete: () => {
                location.reload();
            }
        });

        // 6. Camera Shake (Simulated)
        gsap.to(this.camera.position, {
            x: 0.5, y: 0.5,
            duration: 0.1,
            yoyo: true,
            repeat: 10
        });
    }
}

// --- Idle Manager ---

class IdleManager {
    constructor(app) {
        this.app = app;
        this.idleTime = 30000; // 30 seconds
        this.timer = null;
        this.isCollapsed = false;

        this.restartOverlay = document.getElementById('restart-overlay');
        this.restartOverlay.addEventListener('click', () => {
            if (this.isCollapsed) this.triggerBigBang();
        });

        this.resetTimer = this.resetTimer.bind(this);
        this.start();
    }

    start() {
        ['mousemove', 'mousedown', 'keypress', 'touchstart'].forEach(evt => {
            document.addEventListener(evt, this.resetTimer);
        });
        this.resetTimer();
    }

    resetTimer() {
        if (this.isCollapsed) return;
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.collapseUniverse(), this.idleTime);
    }

    collapseUniverse() {
        this.isCollapsed = true;
        this.app.collapseUniverse(this);
    }

    triggerBigBang() {
        this.restartOverlay.classList.remove('visible');
        this.app.igniteBigBang();
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    window.app = new BlackHoleApp();
    window.idleManager = new IdleManager(window.app);
});
