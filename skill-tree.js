import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const skillCategories = [
    { name: 'Mobile & Web', angle: 0, skills: ['Flutter', 'Dart', 'HTML/CSS', 'React', 'Three.js'] },
    { name: 'Backend', angle: Math.PI / 2, skills: ['Python', 'Flask', 'Django', 'REST APIs', 'SQL'] },
    { name: 'AI, GIS & Data', angle: Math.PI, skills: ['Agentic AI', 'GIS', 'Gemini API', 'Pandas', 'PyTorch'] },
    { name: 'DevOps & Cloud', angle: -Math.PI / 2, skills: ['Docker', 'AWS', 'CI/CD', 'Git'] },
];

export function initSkillTree(container, reducedMotion) {
    const overlay = container.querySelector('#tree-overlay');
    const buttons = document.querySelector('.tree-controls');
    const scene = new THREE.Scene();
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 150);
    camera.position.set(0, 6, 32);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.autoRotate = !reducedMotion.matches;
    controls.autoRotateSpeed = 1.35;
    controls.minPolarAngle = Math.PI / 2.5;
    controls.maxPolarAngle = Math.PI / 2.5;

    scene.add(new THREE.AmbientLight(0xffe5d0, 1.75));
    const warmLight = new THREE.PointLight(0xff976e, 220, 45);
    warmLight.position.set(4, 5, 5);
    scene.add(warmLight);
    const coolLight = new THREE.PointLight(0xaa89f9, 140, 40);
    coolLight.position.set(-6, -2, -6);
    scene.add(coolLight);

    const bark = new THREE.MeshStandardMaterial({
        color: 0xb67256, emissive: 0x392330, roughness: .39, metalness: .46
    });
    const copper = new THREE.MeshBasicMaterial({ color: 0xffa376 });
    const lilac = new THREE.MeshBasicMaterial({ color: 0xe1bbff });
    const tree = new THREE.Group();
    const labels = [];
    scene.add(tree);

    function branch(points, thickness, material = bark) {
        const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
        const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, 16, thickness, 7, false), material);
        tree.add(mesh);
    }

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.25, .65, 8.2, 10), bark);
    trunk.position.y = -3.7;
    tree.add(trunk);
    for (let i = 0; i < 9; i++) {
        const angle = i * Math.PI * 2 / 9;
        const x = Math.sin(angle);
        const z = Math.cos(angle);
        branch([[0, -5.8, 0], [x * 1.2, -7.3, z * 1.2], [x * 4.8, -8, z * 4.8]], .11);
        branch([[0, -.3, 0], [x * 2.9, 2, z * 2.9], [x * 3.9, 5.3, z * 3.9]], .055);
    }

    const nodeGeometry = new THREE.SphereGeometry(.15, 12, 12);

    function addNode(name, position, isCategory = false) {
        const node = new THREE.Mesh(nodeGeometry, isCategory ? copper : lilac);
        node.position.set(...position);
        node.scale.setScalar(isCategory ? 2.05 : 1);
        tree.add(node);

        const element = document.createElement('div');
        element.className = 'skill-3d-label';
        if (isCategory) element.classList.add('skill-category');
        element.textContent = name;
        overlay.append(element);
        labels.push({ element, position: node.position, isCategory });
    }

    skillCategories.forEach(({ name, angle, skills }) => {
        const radius = 7.35;
        const x = Math.sin(angle) * radius;
        const z = Math.cos(angle) * radius;
        const end = [x, 0, z];
        branch([[0, -3.2, 0], [x * .45, -1.3, z * .45], end], .14);
        addNode(name, end, true);
        skills.forEach((skill, index) => {
            const subAngle = angle + (index - (skills.length - 1) / 2) * .40;
            const reach = 9.6 + (index % 2) * 1.15;
            const tip = [Math.sin(subAngle) * reach, 2.5 + (index % 3) * 1.3, Math.cos(subAngle) * reach];
            branch([end, [x * .58 + tip[0] * .42, .8, z * .58 + tip[2] * .42], tip], .055);
            addNode(skill, tip);
        });
    });

    const positions = new Float32Array(250 * 3);
    for (let i = 0; i < positions.length; i++) positions[i] = (Math.random() - .5) * 28;
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
        color: 0xffb68d, size: .095, transparent: true, opacity: .6
    }));
    scene.add(dust);

    const projected = new THREE.Vector3();
    const cameraToNode = new THREE.Vector3();
    const normal = new THREE.Vector3();
    let width = 1;
    let height = 1;
    let visible = false;
    let dragging = false;
    let resumeTimer;

    function render() {
        camera.updateMatrixWorld();
        labels.forEach(({ element, position, isCategory }) => {
            cameraToNode.subVectors(position, camera.position).normalize();
            normal.set(position.x, 0, position.z).normalize();
            if (cameraToNode.dot(normal) >= -.13) {
                element.style.opacity = '0';
                return;
            }

            projected.copy(position).project(camera);
            element.style.opacity = '1';
            element.style.left = `${(projected.x * .5 + .5) * width}px`;
            element.style.top = `${(-projected.y * .5 + .5) * height}px`;
            element.style.transform = `translate(-50%, ${isCategory ? '12%' : '-117%'})`;
            element.style.zIndex = Math.round((1 - projected.z) * 10000);
        });
        renderer.render(scene, camera);
    }

    function resumeRotation() {
        clearTimeout(resumeTimer);
        resumeTimer = setTimeout(() => {
            controls.autoRotate = !reducedMotion.matches && !dragging;
        }, 3200);
    }

    controls.addEventListener('start', () => {
        clearTimeout(resumeTimer);
        controls.autoRotate = false;
        dragging = true;
    });
    controls.addEventListener('end', () => {
        dragging = false;
        resumeRotation();
    });

    const axis = new THREE.Vector3(0, 1, 0);
    buttons.querySelectorAll('button').forEach(button => {
        button.addEventListener('click', () => {
            controls.autoRotate = false;
            camera.position.applyAxisAngle(axis, Number(button.dataset.treeView) * Math.PI / 2);
            controls.update();
            render();
            resumeRotation();
        });
    });
    buttons.hidden = false;

    new ResizeObserver(() => {
        width = container.clientWidth;
        height = container.clientHeight;
        if (!width || !height) return;
        camera.aspect = width / height;
        camera.position.setLength(32 * Math.max(1, .95 / camera.aspect));
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
        if (visible) render();
    }).observe(container);

    controls.addEventListener('change', () => {
        if (visible && !controls.autoRotate) render();
    });

    function animate(time) {
        controls.update();
        dust.rotation.y = time * -.00013;
        render();
    }

    function updateAnimation() {
        renderer.setAnimationLoop(visible && !reducedMotion.matches ? animate : null);
        if (visible) render();
    }

    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        updateAnimation();
    }).observe(container);

    reducedMotion.addEventListener('change', () => {
        controls.autoRotate = !reducedMotion.matches && !dragging;
        updateAnimation();
    });
}
