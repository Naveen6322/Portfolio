import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const canvas = document.getElementById("scene-canvas");
const stage = document.getElementById("stage");
const spacer = document.getElementById("scroll-spacer");
const progressLine = document.getElementById("progress-line");
const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!canvas || !stage || !spacer) throw new Error("Portfolio stage elements are missing.");

const css = getComputedStyle(document.documentElement);
const cssColor = (name) => css.getPropertyValue(name).trim();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, .02, 100);
camera.position.set(0, .35, 10);

const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
});

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(cssColor("--cream"), 0);
scene.fog = new THREE.Fog(cssColor("--cream"), 10, 24);

const keyLight = new THREE.DirectionalLight(cssColor("--cream"), 2.6);
keyLight.position.set(4, 6, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.bias = -.0002;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(cssColor("--accent"), 1.15);
rimLight.position.set(-5, 3, -4);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight(cssColor("--sky"), .9);
fillLight.position.set(5, 1, 4);
scene.add(fillLight);

scene.add(new THREE.HemisphereLight(cssColor("--cream"), cssColor("--blush"), .9));

const objectCluster = new THREE.Group();
scene.add(objectCluster);

const skillCards = new THREE.Group();
scene.add(skillCards);

const ringGroup = new THREE.Group();
scene.add(ringGroup);

const dustGeometry = new THREE.BufferGeometry();
const dustPositions = new Float32Array(600 * 3);
for (let index = 0; index < dustPositions.length; index += 3) {
    dustPositions[index] = (Math.random() - .5) * 16;
    dustPositions[index + 1] = (Math.random() - .5) * 12;
    dustPositions[index + 2] = (Math.random() - .5) * 16;
}
dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
const dustMaterial = new THREE.PointsMaterial({
    color: cssColor("--cream"),
    size: .045,
    transparent: true,
    opacity: 0,
    depthWrite: false,
});
const dust = new THREE.Points(dustGeometry, dustMaterial);
scene.add(dust);

const insideGlow = new THREE.PointLight(cssColor("--accent"), 0, 12);
insideGlow.position.set(0, 1.05, 0);
scene.add(insideGlow);

let animationFrame = null;
let isHidden = document.hidden;
let maxScroll = 1;
let pTarget = 0;
let pSmooth = 0;
let lenis = null;
let isMobile = matchMedia("(max-width: 760px)").matches;
let clock = new THREE.Clock();
let lastFrameTime = 0;

const CHAPTER_RANGES = [
    { id: "hero", start: 0, peak: .06, end: .16 },
    { id: "work", start: .12, peak: .21, end: .31 },
    { id: "push", start: .28, peak: .38, end: .50 },
    { id: "skills", start: .62, peak: .71, end: .82 },
    { id: "resume", start: .82, peak: .88, end: .94 },
    { id: "contact", start: .94, peak: .97, end: 1 },
];

const CHAPTERS = CHAPTER_RANGES.map((range) => ({
    ...range,
    element: document.querySelector(`[data-chapter="${range.id}"]`),
}));

const BACKGROUND_STOPS = [
    { progress: 0, top: "--cream", bottom: "--blush" },
    { progress: .15, top: "--blush", bottom: "--peach" },
    { progress: .35, top: "--blush", bottom: "--lilac" },
    { progress: .55, top: "--lilac", bottom: "--periwinkle" },
    { progress: .70, top: "--sky", bottom: "--lilac" },
    { progress: .88, top: "--mint", bottom: "--cream" },
    { progress: 1, top: "--cream", bottom: "--blush" },
];

/*
 * CAMERA_KEYFRAMES controls the complete pastel-object journey.
 * clusterPosition, clusterRotation, cameraPosition and lookAt are
 * interpolated from pSmooth inside the render loop.
 */
const CAMERA_KEYFRAMES = [
    {
        progress: 0,
        cameraPosition: [0, .35, 10],
        lookAt: [0, .15, 0],
        clusterPosition: [0, .8, 0],
        clusterRotation: [0, 0, 0],
        clusterScale: 1,
        clusterOpacity: 1,
        ringOpacity: 0,
        blurPx: 0,
        mobileCameraPosition: [0, .35, 10],
        mobileLookAt: [0, .15, 0],
        mobileClusterPosition: [0, .8, 0],
    },
    {
        progress: .12,
        cameraPosition: [0, .35, 10],
        lookAt: [0, .15, 0],
        clusterPosition: [-1.35, .8, 0],
        clusterRotation: [0, .18, -.04],
        clusterScale: .9,
        clusterOpacity: 1,
        ringOpacity: .15,
        blurPx: 0,
        mobileCameraPosition: [0, .35, 10],
        mobileLookAt: [0, .15, 0],
        mobileClusterPosition: [0, .8, 0],
    },
    {
        progress: .28,
        cameraPosition: [.35, .55, 7.2],
        lookAt: [0, .7, 0],
        clusterPosition: [-1.05, .55, 0],
        clusterRotation: [.05, .28, -.05],
        clusterScale: .95,
        clusterOpacity: 1,
        ringOpacity: .35,
        blurPx: 1.4,
        mobileCameraPosition: [0, .55, 8],
        mobileLookAt: [0, .7, 0],
        mobileClusterPosition: [0, .55, 0],
    },
    {
        progress: .50,
        cameraPosition: [.55, .85, 4.8],
        lookAt: [0, 1.05, 0],
        clusterPosition: [-.65, .55, 0],
        clusterRotation: [.08, .42, -.08],
        clusterScale: 1,
        clusterOpacity: 1,
        ringOpacity: 1,
        blurPx: .45,
        mobileCameraPosition: [0, .75, 6.2],
        mobileLookAt: [0, 1.05, 0],
        mobileClusterPosition: [0, .55, 0],
    },
    {
        progress: .62,
        cameraPosition: [0, 1.05, .65],
        lookAt: [0, 1.05, 0],
        clusterPosition: [0, 1.05, 0],
        clusterRotation: [0, .45, 0],
        clusterScale: .85,
        clusterOpacity: 0,
        ringOpacity: 1,
        blurPx: 3.2,
        mobileCameraPosition: [0, 1.05, .65],
        mobileLookAt: [0, 1.05, 0],
        mobileClusterPosition: [0, 1.05, 0],
    },
    {
        progress: .82,
        cameraPosition: [0, 1.05, -6],
        lookAt: [0, 1.05, 0],
        clusterPosition: [0, 1.05, 0],
        clusterRotation: [0, .45, 0],
        clusterScale: .35,
        clusterOpacity: 0,
        ringOpacity: 0,
        blurPx: 0,
        mobileCameraPosition: [0, 1.05, -6],
        mobileLookAt: [0, 1.05, 0],
        mobileClusterPosition: [0, 1.05, 0],
    },
    {
        progress: .94,
        cameraPosition: [4.8, 1.05, 7.2],
        lookAt: [0, 1.05, 0],
        clusterPosition: [-1.35, .55, 0],
        clusterRotation: [0, -.18, .03],
        clusterScale: .55,
        clusterOpacity: .85,
        ringOpacity: 0,
        blurPx: .35,
        mobileCameraPosition: [0, .85, 8.5],
        mobileLookAt: [0, .85, 0],
        mobileClusterPosition: [-.55, .55, 0],
    },
    {
        progress: 1,
        cameraPosition: [0, .35, 10],
        lookAt: [0, .15, 0],
        clusterPosition: [0, .8, 0],
        clusterRotation: [0, 0, 0],
        clusterScale: 1,
        clusterOpacity: 1,
        ringOpacity: 0,
        blurPx: 0,
        mobileCameraPosition: [0, .35, 10],
        mobileLookAt: [0, .15, 0],
        mobileClusterPosition: [0, .8, 0],
    },
];

// Edit this one array to change the Skills chapter.
const SKILLS = {
    Creative: ["Video Editing", "Graphic Design", "Photoshop"],
    Technical: [
        "Python",
        "Django",
        "Django REST Framework",
        "SQL",
        "SAP ABAP",
        "JavaScript",
        "Git",
        "Postman",
    ],
};

const timelineEntries = [...document.querySelectorAll(".timeline article")];
const timelineMarker = document.createElement("span");
timelineMarker.className = "timeline-marker";
document.querySelector(".timeline")?.append(timelineMarker);

const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const smoothStep = (from, to, value) => {
    const x = clamp((value - from) / (to - from));
    return x * x * (3 - 2 * x);
};

function chapterOpacity(p, range) {
    if (p < range.start || p > range.end) return 0;
    if (p < range.peak) return smoothStep(range.start, range.peak, p);
    return 1 - smoothStep(range.peak, range.end, p);
}

function updateChapters(p) {
    CHAPTERS.forEach((chapter) => {
        if (!chapter.element) return;
        const opacity = chapterOpacity(p, chapter);
        const enter = smoothStep(chapter.start, chapter.peak, p);
        const leave = smoothStep(chapter.peak, chapter.end, p);
        const y = 24 * (1 - enter) - 24 * leave;
        chapter.element.style.opacity = opacity.toFixed(3);
        chapter.element.style.transform = `translateY(${y.toFixed(2)}px)`;
        const active = opacity > .05;
        chapter.element.style.pointerEvents = active ? "auto" : "none";
        chapter.element.inert = !active;
        chapter.element.setAttribute("aria-hidden", String(!active));
    });

    progressLine.style.transform = `scaleX(${p.toFixed(4)})`;

    const resumeProgress = clamp((p - .82) / .12);
    timelineEntries.forEach((entry, index) => {
        const entryProgress = clamp((resumeProgress - index * .16) / .22);
        entry.style.opacity = entryProgress.toFixed(3);
        entry.style.transform = `translateY(${(24 * (1 - entryProgress)).toFixed(2)}px)`;
    });

    timelineMarker.style.top = timelineEntries.length > 1
        ? `${resumeProgress * 100}%`
        : "0%";
}

function updateScrollBounds() {
    maxScroll = Math.max(1, spacer.offsetHeight - innerHeight);
    pTarget = clamp(scrollY / maxScroll);
    if (lenis) lenis.resize();
}

function setupLenis() {
    if (prefersReducedMotion) return;
    if (!window.Lenis) {
        addEventListener("scroll", () => {
            pTarget = clamp(scrollY / maxScroll);
            requestRender();
        }, { passive: true });
        return;
    }

    lenis = new window.Lenis({ smoothWheel: true, lerp: .08, wheelMultiplier: .9 });
    lenis.on("scroll", ({ scroll }) => {
        pTarget = clamp(scroll / maxScroll);
        requestRender();
    });
}

function renderSkills() {
    const list = document.getElementById("skills-list");
    if (!list) return;
    Object.entries(SKILLS).forEach(([group, skills]) => {
        const item = document.createElement("div");
        const title = document.createElement("h3");
        const text = document.createElement("p");
        title.textContent = group;
        text.textContent = skills.join(" · ");
        item.append(title, text);
        list.append(item);
    });
}

/*
 * OBJECT_POSITIONS is the single place to tune the hero cluster.
 * Position numbers are in Three.js scene units.
 */
const OBJECT_POSITIONS = {
    reel: [-1.7, .45, 0],
    clapper: [-.2, -.65, .15],
    play: [1.25, .45, .05],
    lens: [.1, 1.25, -.05],
    ring: [0, .65, -.5],
};

function pastelMaterial(variableName, roughness = .28) {
    return new THREE.MeshPhysicalMaterial({
        color: cssColor(variableName),
        roughness,
        metalness: .02,
        clearcoat: .7,
        clearcoatRoughness: .18,
        transparent: true,
    });
}

function configureClusterMesh(mesh) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.isClusterObject = true;
    return mesh;
}

function createObjectCluster() {
    // Film reel: torus, side cylinder and five visible sprocket holes.
    const reelMaterial = pastelMaterial("--lilac", .24);
    const reel = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, .22, 24, 64),
        reelMaterial,
    );
    reel.position.set(...OBJECT_POSITIONS.reel);
    reel.rotation.x = Math.PI * .12;
    reel.userData.basePosition = reel.position.clone();
    reel.userData.floatOffset = .2;
    objectCluster.add(reel);

    const reelSide = new THREE.Mesh(
        new THREE.CylinderGeometry(.82, .82, .16, 48),
        pastelMaterial("--sky", .22),
    );
    reelSide.position.set(...OBJECT_POSITIONS.reel);
    reelSide.position.z += .03;
    reelSide.rotation.x = Math.PI * .5;
    reelSide.userData.basePosition = reelSide.position.clone();
    reelSide.userData.floatOffset = .8;
    objectCluster.add(reelSide);

    for (let index = 0; index < 5; index += 1) {
        const angle = index / 5 * Math.PI * 2;
        const hole = new THREE.Mesh(
            new THREE.CylinderGeometry(.15, .15, .18, 24),
            pastelMaterial("--periwinkle", .3),
        );
        hole.position.set(
            reel.position.x + Math.cos(angle) * .55,
            reel.position.y + Math.sin(angle) * .55,
            reel.position.z + .12,
        );
        hole.rotation.x = Math.PI * .5;
        hole.userData.basePosition = hole.position.clone();
        hole.userData.floatOffset = index * .3;
        objectCluster.add(hole);
    }

    // Rounded clapperboard.
    const board = new THREE.Mesh(
        new RoundedBoxGeometry(2.25, 1.35, .18, 8, .16),
        pastelMaterial("--blush", .25),
    );
    board.position.set(...OBJECT_POSITIONS.clapper);
    board.rotation.z = -.12;
    board.userData.basePosition = board.position.clone();
    board.userData.floatOffset = 1.1;
    objectCluster.add(board);

    const clapperTop = new THREE.Mesh(
        new RoundedBoxGeometry(2.25, .38, .22, 8, .12),
        pastelMaterial("--accent-3", .22),
    );
    clapperTop.position.set(
        OBJECT_POSITIONS.clapper[0],
        OBJECT_POSITIONS.clapper[1] + .72,
        OBJECT_POSITIONS.clapper[2] + .08,
    );
    clapperTop.rotation.z = -.12;
    clapperTop.userData.basePosition = clapperTop.position.clone();
    clapperTop.userData.floatOffset = 1.4;
    objectCluster.add(clapperTop);

    // Big rounded play button.
    const playShape = new THREE.Shape();
    playShape.moveTo(-.38, -.62);
    playShape.lineTo(.62, 0);
    playShape.lineTo(-.38, .62);
    playShape.closePath();

    const play = new THREE.Mesh(
        new THREE.ExtrudeGeometry(playShape, {
            depth: .18,
            bevelEnabled: true,
            bevelSegments: 5,
            bevelSize: .08,
            bevelThickness: .08,
        }),
        pastelMaterial("--accent", .18),
    );
    play.position.set(...OBJECT_POSITIONS.play);
    play.rotation.y = -.12;
    play.userData.basePosition = play.position.clone();
    play.userData.floatOffset = 1.7;
    objectCluster.add(play);

    // Camera lens: nested cylinders and a glossy glass sphere.
    const lensBarrel = new THREE.Mesh(
        new THREE.CylinderGeometry(.62, .82, 1.25, 48),
        pastelMaterial("--mint", .16),
    );
    lensBarrel.position.set(...OBJECT_POSITIONS.lens);
    lensBarrel.rotation.x = Math.PI * .5;
    lensBarrel.userData.basePosition = lensBarrel.position.clone();
    lensBarrel.userData.floatOffset = 2.1;
    objectCluster.add(lensBarrel);

    const lensGlass = new THREE.Mesh(
        new THREE.SphereGeometry(.46, 48, 48),
        new THREE.MeshPhysicalMaterial({
            color: cssColor("--sky"),
            roughness: .08,
            metalness: .02,
            transmission: .18,
            transparent: true,
            opacity: .92,
            clearcoat: 1,
        }),
    );
    lensGlass.position.set(
        OBJECT_POSITIONS.lens[0],
        OBJECT_POSITIONS.lens[1],
        OBJECT_POSITIONS.lens[2] + .72,
    );
    lensGlass.userData.basePosition = lensGlass.position.clone();
    lensGlass.userData.floatOffset = 2.5;
    objectCluster.add(lensGlass);

    // Glossy floating blobs.
    const blobCount = isMobile ? 4 : 7;
    const blobColors = [
        "--blush",
        "--lilac",
        "--periwinkle",
        "--sky",
        "--mint",
        "--accent",
        "--accent-3",
    ];
    const blobPositions = [
        [-2.35, 2.05, -.4],
        [2.15, 1.9, -.6],
        [-2.45, -.95, -.2],
        [2.4, -.8, -.1],
        [.85, 2.35, -.8],
        [-.75, -1.55, -.5],
        [2.7, .15, -.9],
    ];
    for (let index = 0; index < blobCount; index += 1) {
        const blob = new THREE.Mesh(
            new THREE.SphereGeometry(.28 + index * .045, 32, 32),
            pastelMaterial(blobColors[index], .18),
        );
        blob.position.set(...blobPositions[index]);
        blob.scale.set(1, .78 + index * .04, 1);
        blob.userData.basePosition = blob.position.clone();
        blob.userData.floatOffset = index * .48;
        objectCluster.add(blob);
    }

    objectCluster.traverse((object) => {
        if (object.isMesh) configureClusterMesh(object);
    });
}

function createGlowingRing() {
    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(3.1, .16, 32, 96),
        new THREE.MeshStandardMaterial({
            color: cssColor("--lilac"),
            emissive: cssColor("--periwinkle"),
            emissiveIntensity: .55,
            roughness: .18,
            transparent: true,
            opacity: 0,
        }),
    );
    ring.position.set(0, 1.05, -.2);
    ring.userData.isRing = true;
    ringGroup.add(ring);

    const glow = new THREE.Mesh(
        new THREE.TorusGeometry(3.35, .05, 24, 96),
        new THREE.MeshBasicMaterial({
            color: cssColor("--cream"),
            transparent: true,
            opacity: 0,
        }),
    );
    glow.position.copy(ring.position);
    ringGroup.add(glow);
}

function createSkillCards() {
    const skills = Object.values(SKILLS).flat();
    skills.forEach((skill, index) => {
        const textureCanvas = document.createElement("canvas");
        textureCanvas.width = 512;
        textureCanvas.height = 160;
        const context = textureCanvas.getContext("2d");
        context.fillStyle = cssColor("--cream");
        context.strokeStyle = cssColor(index % 2 === 0 ? "--accent" : "--accent-2");
        context.lineWidth = 12;
        context.beginPath();
        context.roundRect(18, 18, 476, 124, 28);
        context.fill();
        context.stroke();
        context.fillStyle = cssColor("--ink");
        context.font = "700 42px Nunito, Arial";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(skill, 256, 80);

        const texture = new THREE.CanvasTexture(textureCanvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        const material = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const card = new THREE.Mesh(
            new THREE.PlaneGeometry(2.2, .68),
            material,
        );
        card.userData.angle = index / skills.length * Math.PI * 2;
        card.userData.index = index;
        skillCards.add(card);
    });
}

function lerpArray(from, to, amount) {
    return from.map((value, index) => THREE.MathUtils.lerp(value, to[index], amount));
}

function getCameraBeat(p) {
    if (p <= 0) return CAMERA_KEYFRAMES[0];

    for (let index = 1; index < CAMERA_KEYFRAMES.length; index += 1) {
        const end = CAMERA_KEYFRAMES[index];
        const start = CAMERA_KEYFRAMES[index - 1];
        if (p <= end.progress) {
            const amount = smoothStep(start.progress, end.progress, p);
            const startCamera = isMobile ? start.mobileCameraPosition : start.cameraPosition;
            const endCamera = isMobile ? end.mobileCameraPosition : end.cameraPosition;
            const startLook = isMobile ? start.mobileLookAt : start.lookAt;
            const endLook = isMobile ? end.mobileLookAt : end.lookAt;
            const startCluster = isMobile ? start.mobileClusterPosition : start.clusterPosition;
            const endCluster = isMobile ? end.mobileClusterPosition : end.clusterPosition;

            return {
                cameraPosition: lerpArray(startCamera, endCamera, amount),
                lookAt: lerpArray(startLook, endLook, amount),
                clusterPosition: lerpArray(startCluster, endCluster, amount),
                clusterRotation: lerpArray(start.clusterRotation, end.clusterRotation, amount),
                clusterScale: THREE.MathUtils.lerp(start.clusterScale, end.clusterScale, amount),
                clusterOpacity: THREE.MathUtils.lerp(start.clusterOpacity, end.clusterOpacity, amount),
                ringOpacity: THREE.MathUtils.lerp(start.ringOpacity, end.ringOpacity, amount),
                blurPx: THREE.MathUtils.lerp(start.blurPx, end.blurPx, amount),
            };
        }
    }

    return CAMERA_KEYFRAMES[CAMERA_KEYFRAMES.length - 1];
}

function getBackgroundBeat(p) {
    for (let index = 1; index < BACKGROUND_STOPS.length; index += 1) {
        const end = BACKGROUND_STOPS[index];
        const start = BACKGROUND_STOPS[index - 1];
        if (p <= end.progress) {
            const amount = smoothStep(start.progress, end.progress, p);
            const top = new THREE.Color(cssColor(start.top))
                .lerp(new THREE.Color(cssColor(end.top)), amount);
            const bottom = new THREE.Color(cssColor(start.bottom))
                .lerp(new THREE.Color(cssColor(end.bottom)), amount);
            return { top, bottom };
        }
    }
    const last = BACKGROUND_STOPS[BACKGROUND_STOPS.length - 1];
    return {
        top: new THREE.Color(cssColor(last.top)),
        bottom: new THREE.Color(cssColor(last.bottom)),
    };
}

function setObjectOpacity(root, opacity) {
    root.traverse((object) => {
        if (!object.isMesh) return;
        const materials = Array.isArray(object.material)
            ? object.material
            : [object.material];
        materials.forEach((material) => {
            material.transparent = true;
            material.opacity = opacity;
            material.needsUpdate = true;
        });
    });
}

function updateCluster(p) {
    const elapsed = clock.getElapsedTime();
    objectCluster.children.forEach((object) => {
        if (!object.userData.basePosition) return;
        const base = object.userData.basePosition;
        const offset = object.userData.floatOffset || 0;
        object.position.x = base.x + Math.sin(elapsed * .45 + offset) * .025;
        object.position.y = base.y + Math.sin(elapsed * .7 + offset) * .07;
        object.rotation.z += prefersReducedMotion ? 0 : .0008;
        object.rotation.y += prefersReducedMotion ? 0 : .0005;
    });
}

function updateScene(p) {
    const beat = getCameraBeat(p);
    camera.position.set(...beat.cameraPosition);
    camera.lookAt(...beat.lookAt);
    camera.rotation.z = beat.clusterRotation
        ? beat.clusterRotation[2] * .08
        : 0;
    camera.near = .02;
    camera.updateProjectionMatrix();
    canvas.style.filter = `blur(${beat.blurPx.toFixed(2)}px)`;

    objectCluster.position.set(...beat.clusterPosition);
    objectCluster.rotation.set(...beat.clusterRotation);
    objectCluster.scale.setScalar(beat.clusterScale);
    setObjectOpacity(objectCluster, beat.clusterOpacity);

    ringGroup.traverse((object) => {
        if (!object.isMesh) return;
        object.material.transparent = true;
        object.material.opacity =
            beat.ringOpacity * (object.userData.isRing ? 1 : .55);
        object.material.needsUpdate = true;
    });

    const gradient = getBackgroundBeat(p);
    stage.style.background =
        `linear-gradient(${gradient.top.getStyle()}, ${gradient.bottom.getStyle()})`;
    const gradientMid = gradient.top.clone().lerp(gradient.bottom, .5);
    renderer.setClearColor(gradientMid, 0);
    scene.fog.color.copy(gradientMid);

    const insideFade = smoothStep(.50, .62, p);
    const insideFadeOut = 1 - smoothStep(.82, .94, p);
    dustMaterial.opacity = insideFade * insideFadeOut * .8;
    dust.rotation.y = elapsedTime() * .025;
    insideGlow.intensity = insideFade * insideFadeOut * 1.2;

    const resumeFade = smoothStep(.82, .88, p);
    skillCards.visible = p >= .62 && p < .94;
    skillCards.children.forEach((card) => {
        const angle = card.userData.angle;
        const targetX = Math.cos(angle) * 2.8;
        const targetY = 1.05 + Math.sin(angle) * 2.2;
        const targetZ = Math.sin(angle * 2) * .8;
        const progress = smoothStep(.62, .82, p);
        const startX = (card.userData.index % 3 - 1) * 2.4;
        const startY = 1.05 + (card.userData.index % 2 ? 1.2 : -1.2);
        card.position.set(
            THREE.MathUtils.lerp(startX, targetX, progress),
            THREE.MathUtils.lerp(startY, targetY, progress),
            THREE.MathUtils.lerp(10, targetZ, progress),
        );
        card.scale.setScalar(.55 + progress * .45);
        card.lookAt(camera.position);
        card.material.opacity = smoothStep(.62, .68, p) * (1 - resumeFade);
        card.material.needsUpdate = true;
    });

    updateCluster(p);
}

function elapsedTime() {
    return clock.getElapsedTime();
}

function renderFrame(time) {
    if (isHidden) return;
    const frameInterval = isMobile ? 1000 / 30 : 1000 / 60;
    if (time - lastFrameTime < frameInterval) {
        animationFrame = requestAnimationFrame(renderFrame);
        return;
    }
    lastFrameTime = time;

    if (lenis) lenis.raf(time);
    pSmooth += (pTarget - pSmooth) * .07;
    updateChapters(pSmooth);
    updateScene(pSmooth);
    renderer.render(scene, camera);

    animationFrame = null;
    if (Math.abs(pTarget - pSmooth) > .0002) requestRender();
}

function requestRender() {
    if (prefersReducedMotion) {
        pSmooth = 0;
        updateChapters(0);
        updateScene(0);
        renderer.render(scene, camera);
        return;
    }
    if (animationFrame !== null || isHidden) return;
    animationFrame = requestAnimationFrame(renderFrame);
}

function stopLoop() {
    if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    animationFrame = null;
}

function disposeScene() {
    scene.traverse((object) => {
        if (object.isMesh || object.isPoints) {
            object.geometry?.dispose();
            const materials = Array.isArray(object.material)
                ? object.material
                : [object.material];
            materials.forEach((material) => material?.dispose());
        }
    });
    renderer.dispose();
}

addEventListener("resize", () => {
    isMobile = matchMedia("(max-width: 760px)").matches;
    updateScrollBounds();
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    requestRender();
});

addEventListener("scroll", () => {
    pTarget = clamp(scrollY / maxScroll);
    requestRender();
}, { passive: true });

document.querySelectorAll("[data-scroll-to]").forEach((link) => {
    link.addEventListener("click", (event) => {
        event.preventDefault();
        const target = clamp(Number(link.dataset.scrollTo)) * maxScroll;
        if (lenis) lenis.scrollTo(target);
        else scrollTo({ top: target, behavior: prefersReducedMotion ? "auto" : "smooth" });
    });
});

document.addEventListener("visibilitychange", () => {
    isHidden = document.hidden;
    if (isHidden) stopLoop();
    else requestRender();
});

window.addEventListener("beforeunload", disposeScene);

createObjectCluster();
createGlowingRing();
createSkillCards();
setupLenis();
updateScrollBounds();
renderSkills();
requestRender();
