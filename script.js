import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// --- Configuration ---
const CONFIG = {
    colors: {
        primary: 0x00f3ff,
        secondary: 0xbc13fe,
        dark: 0x0a0a0a,
        sky: 0x050510,
        grass: 0x0a2a0a,
        road: 0x111111
    },
    bloom: {
        threshold: 0.2,
        strength: 1.2,
        radius: 0.5
    },
    car: {
        speed: 0,
        maxSpeed: 280,
        acceleration: 0.5,
        deceleration: 0.2,
        turnSpeed: 0.05
    }
};

// --- State ---
const state = {
    currentModel: 'sport',
    speed: 0,
    rpm: 0,
    gear: 1,
    distance: 0
};

// --- Scene Setup ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.colors.sky);
scene.fog = new THREE.FogExp2(CONFIG.colors.sky, 0.02);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 3, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('canvas-container').appendChild(renderer.domElement);

// --- Post Processing ---
const renderScene = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
bloomPass.threshold = CONFIG.bloom.threshold;
bloomPass.strength = CONFIG.bloom.strength;
bloomPass.radius = CONFIG.bloom.radius;

const composer = new EffectComposer(renderer);
composer.addPass(renderScene);
composer.addPass(bloomPass);

// --- Texture Generation ---
function createAsphaltTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, 512, 512);

    // Noise
    for (let i = 0; i < 50000; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? '#222' : '#111';
        ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    // Lines
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(250, 0, 12, 512); // Center line

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 20);
    texture.anisotropy = 16;
    return texture;
}

function createGrassTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0a2a0a';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 100000; i++) {
        ctx.fillStyle = `hsl(${100 + Math.random() * 40}, 40%, ${10 + Math.random() * 10}%)`;
        ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(20, 20);
    return texture;
}

// --- Environment ---
const roadGroup = new THREE.Group();
scene.add(roadGroup);

// Road
const roadGeo = new THREE.PlaneGeometry(10, 400);
const roadMat = new THREE.MeshStandardMaterial({
    map: createAsphaltTexture(),
    roughness: 0.8,
    metalness: 0.1
});
const road = new THREE.Mesh(roadGeo, roadMat);
road.rotation.x = -Math.PI / 2;
road.receiveShadow = true;
roadGroup.add(road);

// Terrain
const terrainGeo = new THREE.PlaneGeometry(200, 400, 50, 50);
// Add some noise to vertices
const pos = terrainGeo.attributes.position;
for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    if (Math.abs(x) > 6) { // Don't modify road area
        pos.setZ(i, Math.random() * 2); // Z is up in geometry before rotation
    }
}
terrainGeo.computeVertexNormals();

const terrainMat = new THREE.MeshStandardMaterial({
    map: createGrassTexture(),
    roughness: 1,
    metalness: 0
});
const terrain = new THREE.Mesh(terrainGeo, terrainMat);
terrain.rotation.x = -Math.PI / 2;
terrain.position.y = -0.1;
terrain.receiveShadow = true;
roadGroup.add(terrain);

// Trees (InstancedMesh for performance)
const treeGeo = new THREE.ConeGeometry(1, 4, 8);
const treeMat = new THREE.MeshStandardMaterial({ color: 0x0a3a0a, roughness: 0.9 });
const treeCount = 200;
const trees = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);

const dummy = new THREE.Object3D();
for (let i = 0; i < treeCount; i++) {
    const x = (Math.random() - 0.5) * 100;
    // Keep away from road
    if (Math.abs(x) < 8) continue;
    
    const z = (Math.random() - 0.5) * 400;
    dummy.position.set(x, 2, z);
    dummy.scale.setScalar(1 + Math.random());
    dummy.updateMatrix();
    trees.setMatrixAt(i, dummy.matrix);
}
roadGroup.add(trees);

// --- Lighting ---
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
dirLight.position.set(10, 20, 10);
dirLight.castShadow = true;
dirLight.shadow.camera.top = 20;
dirLight.shadow.camera.bottom = -20;
dirLight.shadow.camera.left = -20;
dirLight.shadow.camera.right = 20;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
scene.add(dirLight);

// --- Car System ---
const carContainer = new THREE.Group();
scene.add(carContainer);

function createWheel() {
    const wheelGroup = new THREE.Group();
    const geometry = new THREE.CylinderGeometry(0.35, 0.35, 0.3, 32);
    const material = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.z = Math.PI / 2;
    wheelGroup.add(mesh);
    
    // Rim
    const rimGeo = new THREE.TorusGeometry(0.2, 0.02, 16, 16);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.1 });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.y = Math.PI / 2;
    wheelGroup.add(rim);
    
    return wheelGroup;
}

function createCarModel(type) {
    const group = new THREE.Group();
    
    let bodyGeo, bodyMat, cabinGeo, cabinMat;
    
    if (type === 'sport') {
        // Sport Car
        bodyGeo = new THREE.BoxGeometry(1.8, 0.5, 4);
        bodyMat = new THREE.MeshPhysicalMaterial({ 
            color: 0xff0000, metalness: 0.7, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.1 
        });
        
        cabinGeo = new THREE.BoxGeometry(1.4, 0.4, 2);
        cabinMat = new THREE.MeshPhysicalMaterial({ 
            color: 0x111111, metalness: 0.9, roughness: 0.1, transmission: 0.5, transparent: true 
        });
        
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.5;
        body.castShadow = true;
        group.add(body);
        
        const cabin = new THREE.Mesh(cabinGeo, cabinMat);
        cabin.position.set(0, 0.9, -0.2);
        group.add(cabin);

    } else if (type === 'suv') {
        // SUV
        bodyGeo = new THREE.BoxGeometry(2, 0.8, 4.2);
        bodyMat = new THREE.MeshPhysicalMaterial({ 
            color: 0x2244aa, metalness: 0.5, roughness: 0.3, clearcoat: 0.8 
        });
        
        cabinGeo = new THREE.BoxGeometry(1.8, 0.6, 2.5);
        cabinMat = new THREE.MeshPhysicalMaterial({ 
            color: 0x111111, metalness: 0.9, roughness: 0.1, transmission: 0.5, transparent: true 
        });
        
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.7;
        body.castShadow = true;
        group.add(body);
        
        const cabin = new THREE.Mesh(cabinGeo, cabinMat);
        cabin.position.set(0, 1.4, -0.2);
        group.add(cabin);

    } else if (type === 'cyber') {
        // Cyber Truck-ish
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(0, 1);
        shape.lineTo(2, 1.5); // Roof peak
        shape.lineTo(4, 1);
        shape.lineTo(4, 0);
        shape.lineTo(0, 0);
        
        const extrudeSettings = { steps: 1, depth: 2, bevelEnabled: false };
        bodyGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
        bodyGeo.center(); // Center the geometry
        
        bodyMat = new THREE.MeshStandardMaterial({ 
            color: 0xc0c0c0, metalness: 1.0, roughness: 0.2 
        });
        
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.8;
        body.scale.set(1, 0.8, 1);
        body.castShadow = true;
        group.add(body);
        
        // Light strip
        const lightGeo = new THREE.BoxGeometry(1.8, 0.05, 0.1);
        const lightMat = new THREE.MeshBasicMaterial({ color: 0x00f3ff });
        const light = new THREE.Mesh(lightGeo, lightMat);
        light.position.set(0, 1.0, 2);
        group.add(light);
    }

    // Wheels
    const wheelPositions = [
        { x: -0.9, z: 1.2 }, { x: 0.9, z: 1.2 },
        { x: -0.9, z: -1.2 }, { x: 0.9, z: -1.2 }
    ];
    
    wheelPositions.forEach(pos => {
        const wheel = createWheel();
        wheel.position.set(pos.x, 0.35, pos.z);
        group.add(wheel);
    });

    // Headlights
    const hlGeo = new THREE.BoxGeometry(0.4, 0.1, 0.1);
    const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2 });
    const hlLeft = new THREE.Mesh(hlGeo, hlMat);
    hlLeft.position.set(-0.6, 0.6, 2);
    const hlRight = new THREE.Mesh(hlGeo, hlMat);
    hlRight.position.set(0.6, 0.6, 2);
    group.add(hlLeft);
    group.add(hlRight);

    // Taillights
    const tlGeo = new THREE.BoxGeometry(1.6, 0.1, 0.1);
    const tlMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 2 });
    const tl = new THREE.Mesh(tlGeo, tlMat);
    tl.position.set(0, 0.7, -2);
    group.add(tl);

    return group;
}

let currentCar = createCarModel('sport');
carContainer.add(currentCar);

// --- Interaction ---
let mouseX = 0;
let targetX = 0;

document.addEventListener('mousemove', (e) => {
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
});

// Car Selector
document.querySelectorAll('.selector-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        // UI Update
        document.querySelectorAll('.selector-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        
        // Logic Update
        const model = e.target.dataset.model;
        carContainer.remove(currentCar);
        currentCar = createCarModel(model);
        carContainer.add(currentCar);
    });
});

// --- Animation Loop ---
const speedVal = document.getElementById('speed-val');
const rpmVal = document.getElementById('rpm-val');
const gearVal = document.getElementById('gear-val');

function updateStats() {
    // Simulate speed changes
    if (state.speed < 120) {
        state.speed += 0.5;
    } else {
        // Fluctuate around top speed
        state.speed += (Math.random() - 0.5) * 2;
    }
    
    // Calculate RPM based on speed and gear
    state.rpm = (state.speed / 20) * 1000 + 1000 + Math.random() * 100;
    if (state.rpm > 7000) state.rpm = 4000; // Shift
    
    // Update DOM
    speedVal.textContent = Math.floor(state.speed);
    rpmVal.textContent = (state.rpm / 1000).toFixed(1);
    
    if (state.speed > 100) state.gear = 5;
    else if (state.speed > 80) state.gear = 4;
    else if (state.speed > 50) state.gear = 3;
    else if (state.speed > 20) state.gear = 2;
    else state.gear = 1;
    
    gearVal.textContent = state.gear;
}

function animate() {
    requestAnimationFrame(animate);

    // Car Movement
    targetX = mouseX * 3; // Range of movement
    carContainer.position.x += (targetX - carContainer.position.x) * 0.1;
    
    // Tilt car when turning
    carContainer.rotation.z = (carContainer.position.x - targetX) * 0.1;
    // Bobbing
    carContainer.position.y = Math.sin(Date.now() * 0.01) * 0.02;

    // Environment Movement (Infinite Road)
    const speedFactor = state.speed * 0.01;
    roadMat.map.offset.y -= speedFactor * 0.02;
    
    // Move trees
    roadGroup.position.z += speedFactor;
    if (roadGroup.position.z > 50) {
        roadGroup.position.z = 0;
    }

    updateStats();
    composer.render();
}

animate();

// Resize Handler
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});
