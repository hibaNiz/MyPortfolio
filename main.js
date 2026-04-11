import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// --- Navbar Active State ---
const sections = document.querySelectorAll('section');
const navLinks = document.querySelectorAll('.nav-links a');

window.addEventListener('scroll', () => {
    let current = '';
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        if(pageYOffset >= sectionTop - 200) {
            current = section.getAttribute('id');
        }
    });

    navLinks.forEach(li => {
        li.classList.remove('active');
        if(li.getAttribute('href').includes(current)){
            li.classList.add('active');
        }
    });
});

// --- Interactive Background Glow ---
document.addEventListener('mousemove', (e) => {
    requestAnimationFrame(() => {
        const x = (e.clientX / window.innerWidth) * 100;
        const y = (e.clientY / window.innerHeight) * 100;
        document.documentElement.style.setProperty('--cursor-x', `${x}%`);
        document.documentElement.style.setProperty('--cursor-y', `${y}%`);
        document.documentElement.style.setProperty('--cursor-x-inv', `${100 - x}%`);
        document.documentElement.style.setProperty('--cursor-y-inv', `${100 - y}%`);
    });
});

// --- 3D Magical Skill Tree ---
const container = document.getElementById('tree-container');
const overlay = document.getElementById('tree-overlay');

if(container && overlay) {
    const scene = new THREE.Scene();
    
    // Camera
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
    camera.position.set(0, 5, 30); // Pulled back a bit

    // Renderer
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 2.0;
    // Limit rotation to mostly horizontal to keep "sides" distinct
    controls.minPolarAngle = Math.PI / 2.5; 
    controls.maxPolarAngle = Math.PI / 2.5;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);
    
    const pointLight = new THREE.PointLight(0x16858c, 2, 50); // Teal
    pointLight.position.set(0, 8, 0);
    scene.add(pointLight);

    const pinkLight = new THREE.PointLight(0xfc68b4, 2, 50); // Pink
    pinkLight.position.set(5, -2, -5);
    scene.add(pinkLight);

    // Tree Material
    const material = new THREE.MeshStandardMaterial({ 
        color: 0x216774, // Dark Teal Trunk
        emissive: 0x030608,
        roughness: 0.2,
        metalness: 0.8
    });
    
    // Group to hold everything
    const treeGroup = new THREE.Group();
    scene.add(treeGroup);

    // Skills Data - 4 Categories explicitly on 4 sides (angles: 0, 90, 180, 270)
    // Front: Frontend, Right: Backend, Back: AI/Data, Left: DevOps
    const skillCategories = [
        { 
            name: "Frontend & Mobile", angle: 0,
            skills: ["Flutter", "Dart", "HTML/CSS", "React"] 
        },
        { 
            name: "Backend", angle: Math.PI / 2,
            skills: ["Python", "Django", "REST APIs", "Node.js"] 
        },
        { 
            name: "AI & Data", angle: Math.PI,
            skills: ["TensorFlow", "PyTorch", "Scikit", "SQL", "MongoDB"] 
        },
        { 
            name: "DevOps & Cloud", angle: -Math.PI / 2,
            skills: ["Docker", "AWS", "CI/CD", "Git"] 
        }
    ];

    const labels = [];

    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.6, 10, 8);
    const trunk = new THREE.Mesh(trunkGeo, material);
    trunk.position.y = -5;
    treeGroup.add(trunk);

    skillCategories.forEach(cat => {
        // Base coordinate for this branch
        const radius = 8;
        const heightBase = 0;
        
        // Draw main branch to this category
        const x = Math.sin(cat.angle) * radius;
        const z = Math.cos(cat.angle) * radius;
        const y = heightBase;

        // Path for tube
        const path = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, -3, 0),
            new THREE.Vector3(x/2, -1, z/2),
            new THREE.Vector3(x, y, z)
        ]);
        const branchGeo = new THREE.TubeGeometry(path, 20, 0.1, 8, false);
        const branchMesh = new THREE.Mesh(branchGeo, material);
        treeGroup.add(branchMesh);

        // Category Big Label Node
        const catNodeGeo = new THREE.SphereGeometry(0.3, 16, 16);
        const catNodeMat = new THREE.MeshBasicMaterial({ color: 0xfc68b4 }); // Pink
        const catNodeMesh = new THREE.Mesh(catNodeGeo, catNodeMat);
        catNodeMesh.position.set(x, y, z);
        treeGroup.add(catNodeMesh);

        // Category Label
        const catLabelDiv = document.createElement('div');
        catLabelDiv.className = 'skill-3d-label';
        catLabelDiv.style.borderColor = '#fc68b4';
        catLabelDiv.style.color = '#fc68b4';
        catLabelDiv.textContent = cat.name;
        overlay.appendChild(catLabelDiv);

        labels.push({
            element: catLabelDiv,
            position: catNodeMesh.position,
        });

        // Nodes for sub-skills on this branch
        cat.skills.forEach((skill, idx) => {
            // Spread sub-skills around the branch end
            const subAngle = cat.angle + (idx - cat.skills.length/2) * 0.4 + 0.2;
            const subRadius = radius + 3 + Math.random();
            const subY = y + 2 + Math.random() * 4 + (idx % 2 * 2);
            
            const sx = Math.sin(subAngle) * subRadius;
            const sz = Math.cos(subAngle) * subRadius;
            
            // Sub-branch
            const subPath = new THREE.CatmullRomCurve3([
                new THREE.Vector3(x, y, z),
                new THREE.Vector3(sx, subY, sz)
            ]);
            const subBranchGeo = new THREE.TubeGeometry(subPath, 10, 0.05, 4, false);
            const subBranchMesh = new THREE.Mesh(subBranchGeo, material);
            treeGroup.add(subBranchMesh);

            // Glowing Leaf/Node
            const nodeGeo = new THREE.SphereGeometry(0.15, 16, 16);
            const nodeMat = new THREE.MeshBasicMaterial({ color: 0x16858c }); // Teal
            const nodeMesh = new THREE.Mesh(nodeGeo, nodeMat);
            nodeMesh.position.set(sx, subY, sz);
            treeGroup.add(nodeMesh);

            // Create HTML Label
            const labelDiv = document.createElement('div');
            labelDiv.className = 'skill-3d-label';
            labelDiv.textContent = skill;
            overlay.appendChild(labelDiv);

            labels.push({
                element: labelDiv,
                position: nodeMesh.position,
            });
        });
    });

    // Particle dust
    const dustGeo = new THREE.BufferGeometry();
    const dustCount = 300;
    const dustPositions = new Float32Array(dustCount * 3);
    for(let i=0; i<dustCount * 3; i++) {
        dustPositions[i] = (Math.random() - 0.5) * 30;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({ color: 0xa7759c, size: 0.1, transparent: true, opacity: 0.5 }); // Muted mauve
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    function animate() {
        requestAnimationFrame(animate);
        controls.update();

        // Update labels
        // Project 3D coordinate to 2D screen coordinate
        labels.forEach(label => {
            const worldPos = label.position.clone();
            worldPos.applyMatrix4(treeGroup.matrixWorld);

            // Find vector from camera to object
            const camToObj = worldPos.clone().sub(camera.position).normalize();
            // Object normal (outward from center)
            const normal = worldPos.clone().normalize();
            normal.y = 0; // ignore height
            
            // Dot product to see if facing camera
            const dot = camToObj.dot(normal);

            // If the angle between the node's normal and the camera view vector is negative,
            // it generally means the node is on the "front" side of the cylinder from our perspective.
            if(dot < -0.1) {
                // Facing camera
                label.element.style.opacity = 1;
                label.element.style.pointerEvents = 'auto';
                
                // Project position
                worldPos.project(camera);
                const x = (worldPos.x * .5 + .5) * container.clientWidth;
                const y = (worldPos.y * -.5 + .5) * container.clientHeight;
                
                label.element.style.left = `${x}px`;
                label.element.style.top = `${y}px`;
                // Scale slightly based on depth
                label.element.style.transform = `translate(-50%, -50%) scale(${1 + worldPos.z * 0.15})`;
                // Manage z-index so closer elements appear on top (z is -1 to 1)
                label.element.style.zIndex = Math.round((1 - worldPos.z) * 100);
            } else {
                // Hide if on back side
                label.element.style.opacity = 0;
                label.element.style.pointerEvents = 'none';
            }
        });

        // Slowly rotate dust in opposite direction
        dust.rotation.y -= 0.002;

        renderer.render(scene, camera);
    }
    animate();

    window.addEventListener('resize', () => {
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });
}

// --- Modal Logic ---
const modal = document.getElementById('message-modal');
const openBtn = document.getElementById('open-message-modal');
const closeBtn = document.getElementById('close-modal');

if(openBtn && modal && closeBtn) {
    openBtn.addEventListener('click', () => modal.classList.add('active'));
    closeBtn.addEventListener('click', () => modal.classList.remove('active'));
    modal.addEventListener('click', (e) => {
        if(e.target === modal) modal.classList.remove('active');
    });
}

// Form submission handler
const form = document.getElementById('contact-form');
if(form) {
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        // Since there is no actual backend yet, we simulate a successful send
        alert('Message sent successfully! (Will be connected to backend later)');
        modal.classList.remove('active');
        form.reset();
    });
}

// --- 3D Projects Carousel Logic ---
const projectCards = Array.from(document.querySelectorAll('.project-card'));
const trackContainer = document.querySelector('.projects-track-container');

if (trackContainer && projectCards.length > 0) {
    let currentIndex = 0;
    const total = projectCards.length;

    function updateCarousel() {
        projectCards.forEach((card, i) => {
            let diff = (i - currentIndex) % total;
            if (diff < 0) diff += total;
            if (diff > total / 2) diff -= total; // Normalized circular difference (-2 to 2)

            if (diff === 0) {
                // Active Card in Center
                card.style.transform = `translateX(0) scale(1.05) translateY(10px)`;
                card.style.zIndex = 5;
                card.style.opacity = 1;
                card.style.borderColor = 'rgba(252, 104, 180, 0.5)'; // vibrant pink
                card.style.boxShadow = '0 20px 40px rgba(22, 133, 140, 0.15)'; // teal Glow
            } else if (diff === 1 || diff === -1) {
                // Adjacent Cards spread wider to sides
                const dir = Math.sign(diff);
                const offset = window.innerWidth < 768 ? window.innerWidth / 2.2 : 400; 
                card.style.transform = `translateX(${dir * offset}px) scale(0.85) translateY(-20px)`;
                card.style.zIndex = 4;
                card.style.opacity = 0.6;
                card.style.borderColor = 'var(--card-border)';
                card.style.boxShadow = 'none';
            } else {
                // Hidden / Back cards
                // Set transition to none if jumping from side to side directly over back to avoid snap feeling
                card.style.transform = `translateX(0) scale(0.6) translateY(-40px)`;
                card.style.zIndex = 1;
                card.style.opacity = 0;
                card.style.boxShadow = 'none';
            }
        });
    }

    updateCarousel();
    window.addEventListener('resize', updateCarousel);

    // Auto-play mechanic
    let autoPlay;
    function startAutoPlay() {
        clearInterval(autoPlay);
        autoPlay = setInterval(() => {
            currentIndex = (currentIndex + 1) % total;
            updateCarousel();
        }, 4000);
    }
    
    startAutoPlay();

    let startX = 0; let startY = 0; let isDragging = false;

    // Desktop Dragging
    trackContainer.addEventListener('mousedown', e => {
        startX = e.clientX; isDragging = true; clearInterval(autoPlay);
    });

    trackContainer.addEventListener('mouseup', e => {
        if (!isDragging) return;
        isDragging = false;
        let endX = e.clientX;
        if (startX - endX > 50) {
            currentIndex = (currentIndex + 1) % total; updateCarousel();
        } else if (endX - startX > 50) {
            currentIndex = (currentIndex - 1 + total) % total; updateCarousel();
        }
        startAutoPlay();
    });

    trackContainer.addEventListener('mouseleave', () => {
        if (isDragging) { isDragging = false; startAutoPlay(); }
    });

    // Precise Mobile Touch Swiping
    trackContainer.addEventListener('touchstart', e => {
        startX = e.touches[0].clientX; startY = e.touches[0].clientY; clearInterval(autoPlay);
    }, {passive: true});

    trackContainer.addEventListener('touchend', e => {
        let endX = e.changedTouches[0].clientX; let endY = e.changedTouches[0].clientY;
        let diffX = startX - endX; let diffY = startY - endY;

        if (Math.abs(diffX) > Math.abs(diffY)) {
            if (diffX > 40) { currentIndex = (currentIndex + 1) % total; updateCarousel(); } 
            else if (diffX < -40) { currentIndex = (currentIndex - 1 + total) % total; updateCarousel(); }
        }
        startAutoPlay();
    });

    projectCards.forEach((card, i) => {
        card.addEventListener('click', () => {
            if (currentIndex !== i) {
                currentIndex = i; updateCarousel(); startAutoPlay();
            }
        });
    });
}
// --- Floating Bubbles Generation ---
const bubbleContainer = document.getElementById('bubble-container');
if (bubbleContainer) {
    for (let i = 0; i < 20; i++) {
        const bubble = document.createElement('div');
        bubble.className = 'bubble';
        const size = Math.random() * 15 + 5;
        bubble.style.width = `${size}px`;
        bubble.style.height = `${size}px`;
        bubble.style.left = `${Math.random() * 100}%`;
        bubble.style.animationDuration = `${Math.random() * 10 + 5}s`;
        bubble.style.animationDelay = `${Math.random() * 5}s`;
        bubbleContainer.appendChild(bubble);
    }
}

// --- Experience Swipe Logic ---
const swipeSections = [
    { container: 'experience-swipe', dots: 'experience section dots placeholder' }, // handled separately below for simplicity
    { container: 'edu-cert-swipe', dots: 'edu-dots' }
];

function setupSwipe(containerId, dotsId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const dots = document.querySelectorAll(`#${dotsId} .dot`);
    
    container.addEventListener('scroll', () => {
        const index = Math.round(container.scrollLeft / container.clientWidth);
        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === index);
        });
    });
    
    dots.forEach((dot, i) => {
        dot.addEventListener('click', () => {
            container.scrollTo({
                left: i * container.clientWidth,
                behavior: 'smooth'
            });
        });
    });
}

setupSwipe('experience-swipe', 'experience-dots-placeholder'); // wait, I didn't put id on experience dots
// Let's just rewrite the swipe logic for both clearly.

// Combined Swipe Handler
const swipeConfigs = [
    { id: 'experience-swipe', dotClass: '.dot' }, // for the first one
    { id: 'edu-cert-swipe', dotId: 'edu-dots' }
];

// Experience Dots Fix (I need to check IDs)
const experienceDots = document.querySelector('#experience .swipe-dots');
if (experienceDots) experienceDots.id = 'exp-dots';

setupSwipe('experience-swipe', 'exp-dots');
setupSwipe('edu-cert-swipe', 'edu-dots');

// --- Education & Certifications Tab Switching ---
const eduCertTabs = document.querySelectorAll('.edu-cert-headers .subsection-title');
const eduCertContainer = document.getElementById('edu-cert-swipe');

if (eduCertTabs.length > 0 && eduCertContainer) {
    // Set initial active tab
    eduCertTabs[0].classList.add('active-tab');
    
    eduCertTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const slideIndex = parseInt(tab.getAttribute('data-slide'));
            const scrollDistance = slideIndex * eduCertContainer.clientWidth;
            
            // Update active tab
            eduCertTabs.forEach(t => t.classList.remove('active-tab'));
            tab.classList.add('active-tab');
            
            // Scroll to slide
            eduCertContainer.scrollTo({
                left: scrollDistance,
                behavior: 'smooth'
            });
            
            // Update dots
            const dots = document.querySelectorAll('#edu-dots .dot');
            dots.forEach((dot, idx) => {
                dot.classList.toggle('active', idx === slideIndex);
            });
        });
    });
    
    // Update tabs when scrolling
    eduCertContainer.addEventListener('scroll', () => {
        const scrollPos = eduCertContainer.scrollLeft;
        const slideWidth = eduCertContainer.clientWidth;
        const slideIndex = Math.round(scrollPos / slideWidth);
        
        eduCertTabs.forEach((tab, idx) => {
            tab.classList.toggle('active-tab', idx === slideIndex);
        });
        
        const dots = document.querySelectorAll('#edu-dots .dot');
        dots.forEach((dot, idx) => {
            dot.classList.toggle('active', idx === slideIndex);
        });
    });
}

// --- Custom Cursor & Water Ripple ---
const cursor = document.getElementById('custom-cursor');
const rippleContainer = document.getElementById('ripple-container');

if (cursor && window.innerWidth > 768) {
    document.addEventListener('mousemove', (e) => {
        cursor.style.left = e.clientX + 'px';
        cursor.style.top = e.clientY + 'px';
        
        const target = e.target;
        if (target.tagName === 'A' || target.tagName === 'BUTTON' || target.closest('.project-card') || target.closest('.achievement-card') || target.closest('.edu-card') || target.closest('.cert-card')) {
            cursor.style.transform = 'translate(-50%, -50%) scale(1.8)';
            cursor.style.background = 'radial-gradient(circle, #ffffff 0%, rgba(22, 133, 140, 0.9) 30%, rgba(22, 133, 140, 0) 70%)';
            cursor.style.boxShadow = '0 0 25px rgba(22, 133, 140, 0.6)';
        } else {
            cursor.style.transform = 'translate(-50%, -50%) scale(1)';
            cursor.style.background = 'radial-gradient(circle, #ffffff 0%, rgba(252, 104, 180, 0.8) 30%, rgba(252, 104, 180, 0) 70%)';
            cursor.style.boxShadow = '0 0 20px rgba(252, 104, 180, 0.4)';
        }
    });
}

document.addEventListener('click', (e) => {
    const ripple = document.createElement('div');
    ripple.className = 'ripple';
    
    const size = 60; // Smaller as requested
    ripple.style.width = size + 'px';
    ripple.style.height = size + 'px';
    ripple.style.left = (e.clientX - size / 2) + 'px';
    ripple.style.top = (e.clientY - size / 2) + 'px';
    
    rippleContainer.appendChild(ripple);
    setTimeout(() => ripple.remove(), 800);
});
