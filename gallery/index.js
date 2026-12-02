import * as THREE from "three";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.139.0/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.139.0/examples/jsm/controls/OrbitControls.js";
import * as CANNON from "cannon";

var IS_MOBILE;
if (
  /(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|ipad|iris|kindle|Android|Silk|lge |maemo|midp|mmp|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows (ce|phone)|xda|xiino/i.test(
    navigator.userAgent
  ) ||
  /1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(14|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|14|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|84|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(
    navigator.userAgent.substr(0, 4)
  )
) {
  IS_MOBILE = true;
} else {
  IS_MOBILE = false;
}
const controlsContainer = document.getElementById("controls");
if (IS_MOBILE) document.body.classList.add("mobile");

function controlsHelp() {
  if (IS_MOBILE) {
    return `
        <div>[joystick] - move</div>
        <div>[pinch and swipe] - camera</div>
    `;
  }
  return `
        <div>[W] [A] [S] [D] - move</div>
        <div>[scroll wheel] - zoom</div>
        <div>[click + drag] - camera</div>
    `;
}
controlsContainer.innerHTML = controlsHelp();

// The art and its manifest come from art.drawvid.com (s3://drawvid-art behind
// CloudFront); ../drawvid-art/tools/publish.py uploads pieces, makes their
// thumbnails (at most THUMB px on the long side) and writes the manifest.
// GIFs and videos also have `loop`, a small silent mp4 for the screens.
const ART_HOST = "https://art.drawvid.com/";
const THUMB = 768;
function artUrl(key) {
  return ART_HOST + key.split("/").map(encodeURIComponent).join("/");
}

// Shows a piece's thumbnail, letting the browser pick the full image when
// it's drawn bigger than the thumbnail. A GIF loads in full to animate.
function setArtSources(img, piece, sizes) {
  img.removeAttribute("srcset");
  if (piece.kind === "gif") {
    img.src = artUrl(piece.src);
    return;
  }
  const scale = Math.min(1, THUMB / Math.max(piece.w, piece.h));
  if (scale < 1) {
    img.srcset = `${artUrl(piece.thumb)} ${Math.round(piece.w * scale)}w, ${artUrl(piece.src)} ${piece.w}w`;
    img.sizes = sizes;
  }
  img.src = artUrl(piece.thumb);
}

function openFullscreen(key) {
  window.open("image/?key=" + encodeURIComponent(key), "_blank");
}

// SPLASH: a clicked piece, in full on the computer screen, in either view.
// Clicking the piece opens it full size in a new tab; the X, a click outside
// the computer, or Escape closes it. Videos play here with sound.
const splash = document.getElementById("splash");
const splashImage = document.getElementById("splashImage");
const splashVideo = document.getElementById("splashVideo");
let splashPiece = null;

function openSplash(piece) {
  splashPiece = piece;
  if (piece.kind === "video") {
    splashImage.hidden = true;
    splashVideo.hidden = false;
    splashVideo.poster = artUrl(piece.thumb);
    splashVideo.src = artUrl(piece.src);
    splashVideo.muted = false;
    splashVideo.play().catch(() => {
      // No sound without a fresh tap (some phones): play muted instead.
      splashVideo.muted = true;
      splashVideo.play().catch(() => {});
    });
  } else {
    splashVideo.hidden = true;
    splashImage.hidden = false;
    splashImage.alt = pieceTitle(piece);
    setArtSources(splashImage, piece, "60vh");
  }
  document.getElementById("splashPlaque").firstChild.textContent = pieceTitle(piece);
  splash.hidden = false;
}

function closeSplash() {
  splash.hidden = true;
  splashPiece = null;
  splashVideo.pause();
  splashVideo.removeAttribute("src");
  splashVideo.load();
}

function pieceName(piece) {
  return piece.src.replace(/^.*\//, "").replace(/\.[^.]+$/, "").replace(/_/g, " ");
}

// The name on a piece's plaque: its title from the manifest, or failing that
// its filename.
function pieceTitle(piece) {
  return piece.title || pieceName(piece);
}

// The gold plaque under a computer's screen, as an element over the plate
// (styles.css .plaque, placed per image): the title, at most two lines.
function plaque(piece, className) {
  const plate = document.createElement("div");
  plate.className = "plaque " + className;
  // The longest stretch the text can't break in, so the font can shrink to
  // fit it on one line (styles.css .card-plaque) rather than split a word.
  const title = pieceTitle(piece);
  plate.style.setProperty("--word", Math.max(...title.split(/[\s\u00ad-]+/).map((w) => w.length)));
  const text = document.createElement("span");
  text.textContent = title;
  plate.appendChild(text);
  return plate;
}

let currentView = "3D";
let scroll2D = 0;

// Run once at the end of this module (the page is parsed by then). Not on
// DOMContentLoaded: es-module-shims fires a second one, which ran this twice.
function init() {
  document.getElementById("toggleView").addEventListener("click", toggleView);

  const slider = document.getElementById("sizeSlider");
  setSliderAttributes(slider);
  slider.addEventListener("input", function () {
    adjustImageSize(this.value);
  });

  [splashImage, splashVideo].forEach((el) =>
    el.addEventListener("click", () => {
      openFullscreen(splashPiece.src);
      closeSplash();
    })
  );
  document.getElementById("splashClose").addEventListener("click", closeSplash);
  splash.addEventListener("click", (event) => {
    if (event.target === splash) closeSplash();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !splash.hidden) closeSplash();
  });

  initColumnScrollbar();
  addSkyClouds();
  // The wheel scrolls the pieces wherever it's turned over the frame.
  document.getElementById("galleryContainer").addEventListener(
    "wheel",
    (event) => {
      if (!imageContainer.contains(event.target)) imageContainer.scrollTop += event.deltaY;
    },
    { passive: true }
  );

  if (location.hash === "#2d") toggleView();
}

// The width the static view's pieces get: the screen between the frame's
// columns (styles.css --col and --col-inset, from --beam).
function staticWidth() {
  const w = window.innerWidth;
  const beam = Math.min(0.16 * w, 96, 0.12 * window.innerHeight);
  const column = Math.min(60, Math.max(30, 0.06 * w)) + (beam * 26) / 194;
  return w - 2 * column;
}

// A static view card is the computer, display-frame.png (926x1062), sized by
// its height; with its margins (styles.css .flex-item) it takes
// PIECE_FOOTPRINT of that height along a row.
const PIECE_ASPECT = 926 / 1062;
const PIECE_FOOTPRINT = PIECE_ASPECT + 2 * 0.015;

// Starts at two per row filling a phone, three or more on bigger screens; at
// most one per row.
function setSliderAttributes(slider) {
  const screenWidth = window.innerWidth;
  slider.max = Math.floor(staticWidth() / PIECE_FOOTPRINT); // first: a range clamps value to its max
  if (screenWidth <= 480) {
    slider.min = 80;
    slider.value = Math.floor(staticWidth() / (2 * PIECE_FOOTPRINT)) - 1;
  } else if (screenWidth <= 1024) {
    slider.min = 120;
    slider.value = 220;
  } else {
    slider.min = 150;
    slider.value = 300;
  }
  adjustImageSize(slider.value);
}

function adjustImageSize(value) {
  imageContainer.style.setProperty("--piece", `${value}px`);
  document.querySelectorAll(".flex-item").forEach((item) => {
    item.style.width = `${value * PIECE_ASPECT}px`;
    item.style.height = `${value}px`;
    const img = item.querySelector(".flex-img");
    if (img.srcset) img.sizes = staticSizes(value, img.dataset.aspect);
  });
  updateColumnScrollbar();
}

// How wide a static view piece is drawn, for a card `value` tall: it fits the
// screen's box (styles.css .flex-img), 70% of the card wide and 50.8% tall.
function staticSizes(value, aspect) {
  return `${Math.round(Math.min(0.7 * PIECE_ASPECT, 0.508 * aspect) * value)}px`;
}

function toggleView() {
  const toggleImage = document.getElementById("toggleImage");

  if (currentView === "2D") {
    scroll2D = imageContainer.scrollTop;
    currentView = "3D";
    document.body.classList.remove("view-2d");
    toggleImage.src = "./assets/2d.png";
    controlsContainer.innerHTML = controlsHelp();
    clock.getDelta(); // drop the time spent in 2D so nothing jumps
    simulating = true;
    history.replaceState(null, "", location.pathname + location.search);
  } else {
    currentView = "2D";
    simulating = false;
    updateScreenVideos(); // pauses them all
    releaseControls();
    closeSplash();
    document.body.classList.add("view-2d");
    controlsContainer.innerHTML = "";
    toggleImage.src = "./assets/3d.png";
    imageContainer.scrollTop = scroll2D;
    updateColumnScrollbar();
    history.replaceState(null, "", "#2d");
  }
}

export const W = "w";
export const A = "a";
export const S = "s";
export const D = "d";
export const SHIFT = "shift";
export const DIRECTIONS = [W, A, S, D];

export const fwd = "forward";
export const back = "back";
export const lft = "left";
export const rt = "right";
export const JOY_DIRS = [fwd, back, lft, rt];

export class CharacterControls {
  walkDirection = new THREE.Vector3();
  rotateAngle = new THREE.Vector3(0, 1, 0);
  rotateQuarternion = new THREE.Quaternion();
  cameraTarget = new THREE.Vector3();
  defaultWalkVelocity = 10;
  walkVelocity = 10;
  fadeDuration = 0.2;
  oldPosition = null;
  walkStart = null;

  constructor(model, mixer, animationsMap, camera, currentAction) {
    this.model = model;
    this.mixer = mixer;
    this.animationsMap = animationsMap;
    this.currentAction = currentAction;
    this.camera = camera;
  }

  update(delta, keysPressed, joyValues, isMobile) {
    const directionPressed = DIRECTIONS.some((key) => keysPressed[key] == true);
    const joystickPressed = JOY_DIRS.some((key) => joyValues[key] > 0);

    var play = "idle";
    if ((!isMobile && directionPressed) || (isMobile && joystickPressed)) {
      play = "walk";
      if (this.walkStart === null) {
        this.walkStart = Date.now();
      }

      // calculate towards camera direction
      var angleYCameraDirection = Math.atan2(
        this.camera.position.x - body.position.x,
        this.camera.position.z - body.position.z
      );
      // diagonal movement angle offset
      var directionOffset;
      if (isMobile) {
        directionOffset = this.joyDirectionOffset(joyValues);
      } else {
        directionOffset = this.directionOffset(keysPressed);
      }

      // rotate model
      this.rotateQuarternion.setFromAxisAngle(
        this.rotateAngle,
        angleYCameraDirection + directionOffset
      );
      this.model.quaternion.rotateTowards(this.rotateQuarternion, 0.2);

      // calculate direction
      this.camera.getWorldDirection(this.walkDirection);
      this.walkDirection.y = 0;
      this.walkDirection.normalize();
      this.walkDirection.applyAxisAngle(this.rotateAngle, directionOffset);

      // move model & camera
      body.velocity.set(
        this.walkDirection.x * this.walkVelocity,
        0,
        this.walkDirection.z * this.walkVelocity
      );
    } else {
      this.walkStart = null;
      this.walkVelocity = this.defaultWalkVelocity;
    }

    this.updateCameraTarget();

    this.updateAnim(play, delta);
  }

  updateAnim(play, delta) {
    if (this.currentAction != play) {
      const toPlay = this.animationsMap.get(play);
      const current = this.animationsMap.get(this.currentAction);

      current.fadeOut(this.fadeDuration);
      toPlay.reset().fadeIn(this.fadeDuration).play();

      this.currentAction = play;
    }
    var speedMultiplier = 1;
    if (this.walkStart !== null) {
      var deltat = Date.now() - this.walkStart;
      if (deltat > 2000) {
        speedMultiplier = deltat / 2000;
        if (speedMultiplier > 2) {
          speedMultiplier = 2;
        }
      }
      this.walkVelocity = this.defaultWalkVelocity * speedMultiplier;
    }
    this.mixer.update(delta * speedMultiplier);
  }

  updateCameraTarget() {
    // calculate camera movement
    let moveX =
      (body.velocity.x > 0 ? 1 : -1) *
      Math.abs(body.position.x - body.lastPosition.x);
    let moveZ =
      (body.velocity.z > 0 ? 1 : -1) *
      Math.abs(body.position.z - body.lastPosition.z);
    body.lastPosition = {
      x: body.position.x,
      y: body.position.y,
      z: body.position.z,
    };

    // move camera
    this.camera.position.x += moveX;
    this.camera.position.z += moveZ;

    // update camera target
    this.cameraTarget.x = body.position.x;
    this.cameraTarget.y = body.position.y + 3;
    this.cameraTarget.z = body.position.z;
    orbitControls.target = this.cameraTarget;
  }

  directionOffset(keysPressed) {
    var directionOffset = 0; // w

    if (keysPressed[W]) {
      if (keysPressed[A]) {
        directionOffset = Math.PI / 4; // w+a
      } else if (keysPressed[D]) {
        directionOffset = -Math.PI / 4; // w+d
      }
    } else if (keysPressed[S]) {
      if (keysPressed[A]) {
        directionOffset = Math.PI / 4 + Math.PI / 2; // s+a
      } else if (keysPressed[D]) {
        directionOffset = -Math.PI / 4 - Math.PI / 2; // s+d
      } else {
        directionOffset = Math.PI; // s
      }
    } else if (keysPressed[A]) {
      directionOffset = Math.PI / 2; // a
    } else if (keysPressed[D]) {
      directionOffset = -Math.PI / 2; // d
    }

    return directionOffset;
  }

  joyDirectionOffset(joyValues) {
    var directionOffset = 0; // w

    if (joyValues.forward > 0) {
      if (joyValues.right > 0.25) {
        if (joyValues.right > 0.75) {
          directionOffset = -Math.PI / 2; // d
        } else {
          directionOffset = -Math.PI / 4 - Math.PI / 2; // s+d
        }
      } else if (joyValues.left > 0.25) {
        if (joyValues.left > 0.75) {
          directionOffset = Math.PI / 2; // a
        } else {
          directionOffset = Math.PI / 4 + Math.PI / 2; // s+a
        }
      } else {
        directionOffset = Math.PI; // s
      }
    }
    if (joyValues.backward > 0) {
      if (joyValues.right > 0.25) {
        if (joyValues.right > 0.75) {
          directionOffset = -Math.PI / 2; // d
        } else {
          directionOffset = -Math.PI / 4; // w+d
        }
      } else if (joyValues.left > 0.25) {
        if (joyValues.left > 0.75) {
          directionOffset = Math.PI / 2; // a
        } else {
          directionOffset = Math.PI / 4; // w+a
        }
      }
    }

    return directionOffset;
  }
}

// SCENE
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);

// FOG
scene.fog = new THREE.Fog(0xffffff, 50, 75);

// PHYSICS
const world = new CANNON.World();
// Tweak contact properties.
// Contact stiffness - use to make softer/harder contacts
world.defaultContactMaterial.contactEquationStiffness = 1e9;
// Stabilization time in number of timesteps
world.defaultContactMaterial.contactEquationRelaxation = 4;
const solver = new CANNON.GSSolver();
solver.iterations = 7;
solver.tolerance = 0.1;
world.solver = new CANNON.SplitSolver(solver);
// use this to test non-split solver
// world.solver = solver
world.gravity.set(0, -20, 0);
// Create a contact material (friction coefficient = 0.3a)
var physicsMaterial = new CANNON.Material("physics");
const physics_physics = new CANNON.ContactMaterial(
  physicsMaterial,
  physicsMaterial,
  {
    friction: 0.3,
    restitution: 0.0,
  }
);
// We must add the contact materials to the world
world.addContactMaterial(physics_physics);

// CAMERA
const camera = new THREE.PerspectiveCamera(
  65,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 25, 100);

// RENDERER
const renderer = new THREE.WebGLRenderer({
  antialias: false,
  canvas: document.getElementById("threeCanvas"),
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = false;

// CONTROLS
const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.minDistance = 5;
orbitControls.maxDistance = 15;
orbitControls.enablePan = false;
orbitControls.maxPolarAngle = Math.PI / 2 - 0.05;
orbitControls.update();

// LIGHTS
light();

// FLOOR
generateFloor();

// LOAD ASSETS and BUILD SCENE
const gLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();
const raycaster = new THREE.Raycaster();

var characterControls,
  guy,
  animationsMap = new Map(),
  body;
gLoader.load("./assets/computer_guy_grey.glb", (gltf) => {
  guy = gltf.scene.children[0];
  guy.position.set(0, 1, 0);
  guy.rotation.y = Math.PI;
  scene.add(guy);

  const slipperyMaterial = new CANNON.Material("slippery");
  slipperyMaterial.friction = 0;

  // Player physics body
  const shape = new CANNON.Box(new CANNON.Vec3(1, 1, 1));
  body = new CANNON.Body({
    mass: 1,
    material: slipperyMaterial,
  });
  body.addShape(shape);
  body.position.copy(guy.position);
  body.lastPosition = {
    x: body.position.x,
    y: body.position.y,
    z: body.position.z,
  };
  body.linearDamping = 0.999;
  world.addBody(body);

  const mixer = new THREE.AnimationMixer(guy);
  gltf.animations.forEach((a) => {
    animationsMap.set(a.name, mixer.clipAction(a));
  });
  animationsMap.get("idle").fadeIn(5).play();

  characterControls = new CharacterControls(
    guy,
    mixer,
    animationsMap,
    camera,
    "idle"
  );
});

function getRandomInt(max) {
  return Math.floor(Math.random() * max);
}

const roomSize = 40;
const doorWidth = 1;
const doorHeight = 20;
var room, display;
const roomReady = new Promise((resolve) => {
  gLoader.load("./assets/gallery.glb", (gltf) => {
    room = gltf.scene.getObjectByName("room");
    display = gltf.scene.getObjectByName("display");
    resolve();
  });
});

// One shuffled list for both views: each 3D room hangs the next four pieces
// as it's built, and the static view shows them all in the same order.
let pieces = [];
let next3d = 0;
const imageContainer = document.getElementById("imageContainer");
const manifestReady = fetch(artUrl("manifest.json"))
  .then((res) => res.json())
  .then((manifest) => {
    pieces = shuffle(manifest.pieces);
    buildStaticGallery();
  })
  .catch((err) => console.log("Failed to load the art manifest", err));

Promise.all([roomReady, manifestReady]).then(() => {
  createRoom(0, 0, 0, roomSize, doorWidth, doorHeight); // Central room
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      if (i !== 0 || j !== 0) {
        // Avoid recreating the central room
        createRoom(
          i * roomSize,
          0,
          j * roomSize,
          roomSize,
          doorWidth,
          doorHeight
        );
      }
    }
  }
});

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function buildStaticGallery() {
  const size = document.getElementById("sizeSlider").value;
  pieces.forEach((piece) => imageContainer.appendChild(staticItem(piece, size)));
  updateColumnScrollbar();
}

// The home page's clouds drifting across the sky behind the static view's
// frame, each a random one of assets/clouds.png's four at its own speed
// (styles.css .sky-cloud): five through the strip above the beam, and more at
// every height, glimpsed around the columns as they pass. The negative
// delays spread them across the sky from the start.
function addSkyClouds() {
  const sky = document.getElementById("frameSky");
  for (let i = 0; i < 14; i++) {
    const cloud = document.createElement("div");
    cloud.className = "sky-cloud";
    const seconds = 40 + Math.random() * 50;
    const along = Math.random();
    cloud.style.top =
      i < 5
        ? `calc((var(--beam) * 186 / 194 - var(--cpx) * 16) * ${along * 0.9})`
        : `calc((100% - var(--cpx) * 16) * ${along})`;
    cloud.style.backgroundPositionX = `calc(var(--cpx) * ${-Math.floor(Math.random() * 4) * 32})`;
    cloud.style.animationDuration = `${seconds}s`;
    cloud.style.animationDelay = `${-Math.random() * seconds}s`;
    sky.appendChild(cloud);
  }
}

// The right column is the static view's scrollbar: a translucent thumb on
// its shaft, sized to how much of the gallery is on screen, that shows while
// the pieces scroll (or the column is hovered) and can be dragged. A click
// on the shaft jumps there. The shaft is the column's padding box: its
// capital and base are border (styles.css .frame-column).
const columnRight = document.getElementById("columnRight");
const scrollThumb = document.getElementById("scrollThumb");
let hideThumb;

function updateColumnScrollbar() {
  const { scrollTop, scrollHeight, clientHeight } = imageContainer;
  const track = columnRight.clientHeight;
  const max = scrollHeight - clientHeight;
  columnRight.classList.toggle("scrollable", max > 0);
  if (max <= 0) return;
  const height = Math.max(36, (track * clientHeight) / scrollHeight);
  scrollThumb.style.height = `${height}px`;
  scrollThumb.style.transform = `translateY(${((track - height) * scrollTop) / max}px)`;
}

function initColumnScrollbar() {
  imageContainer.addEventListener(
    "scroll",
    () => {
      updateColumnScrollbar();
      columnRight.classList.add("scrolling");
      clearTimeout(hideThumb);
      hideThumb = setTimeout(() => columnRight.classList.remove("scrolling"), 900);
    },
    { passive: true }
  );

  let drag = null;
  scrollThumb.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    scrollThumb.setPointerCapture(event.pointerId);
    drag = { y: event.clientY, top: imageContainer.scrollTop };
    columnRight.classList.add("dragging");
  });
  scrollThumb.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const { scrollHeight, clientHeight } = imageContainer;
    const travel = columnRight.clientHeight - scrollThumb.offsetHeight;
    imageContainer.scrollTop = drag.top + ((event.clientY - drag.y) * (scrollHeight - clientHeight)) / travel;
  });
  const endDrag = () => {
    drag = null;
    columnRight.classList.remove("dragging");
  };
  scrollThumb.addEventListener("pointerup", endDrag);
  scrollThumb.addEventListener("pointercancel", endDrag);

  columnRight.addEventListener("pointerdown", (event) => {
    if (event.target !== columnRight) return;
    const rect = columnRight.getBoundingClientRect();
    const along = (event.clientY - rect.top - columnRight.clientTop) / columnRight.clientHeight;
    const max = imageContainer.scrollHeight - imageContainer.clientHeight;
    imageContainer.scrollTo({ top: Math.min(1, Math.max(0, along)) * max, behavior: "smooth" });
  });
}

function staticItem(piece, size) {
  const div = document.createElement("div");
  div.className = "flex-item";
  div.style.width = `${size * PIECE_ASPECT}px`;
  div.style.height = `${size}px`;

  const disp = document.createElement("img");
  disp.className = "flex-display";
  disp.src = "./assets/display-frame.png";
  disp.alt = "";

  let art;
  if (piece.loop) {
    // A GIF or video plays its loop while on screen (staticLoops).
    art = document.createElement("video");
    art.muted = true;
    art.loop = true;
    art.playsInline = true;
    art.preload = "none";
    art.poster = artUrl(piece.thumb);
    art.dataset.loop = artUrl(piece.loop);
    staticLoops.observe(art);
  } else {
    // Loads only as it nears the screen.
    art = document.createElement("img");
    art.loading = "lazy";
    art.decoding = "async";
    art.alt = pieceTitle(piece);
    art.dataset.aspect = piece.w / piece.h;
    setArtSources(art, piece, staticSizes(size, art.dataset.aspect));
  }
  art.className = "flex-img";
  art.addEventListener("click", () => openSplash(piece));

  div.appendChild(disp);
  div.appendChild(art);
  div.appendChild(plaque(piece, "card-plaque"));
  return div;
}

const staticLoops = new IntersectionObserver((entries) => {
  entries.forEach(({ target: video, isIntersecting }) => {
    if (isIntersecting) {
      if (!video.src) video.src = video.dataset.loop;
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  });
});

// Art textures get their own loading manager so they don't re-fire the
// scene's onLoad (which starts the render loop) as rooms are added.
const artTextures = new THREE.TextureLoader(new THREE.LoadingManager());
const sharedGeometry = new THREE.PlaneGeometry(5.5, 5.5);
const screenVideos = [];
function hangArt(piece, display, position, x, y, z) {
  display.piece = piece;
  display.children.forEach((child) => (child.piece = piece));
  display.add(plaqueMesh(piece));

  const url = artUrl(piece.thumb);
  // A copy the browser cached without CORS headers fails as a texture; the
  // retry's query string skips that copy (CloudFront's cache ignores it).
  artTextures.load(url, onTexture, undefined, () => artTextures.load(url + "?cors", onTexture));

  function onTexture(texture) {
    const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.FrontSide });
    const plane = new THREE.Mesh(sharedGeometry, material);
    // Fit the piece inside the square screen instead of stretching it.
    const aspect = piece.w / piece.h;
    plane.scale.set(Math.min(1, aspect), Math.min(1, 1 / aspect), 1);
    plane.position.copy(position);
    plane.lookAt(new THREE.Vector3(x, y + 4.7, z));
    scene.add(plane);
    if (piece.loop) screenVideos.push({ piece, material, position, video: null });
  }
}

// The title on a 3D display's gold plate: drawn once onto a small canvas, on
// a plane just in front of the plate (in the display model's own space the
// plate spans x -1.57..1.58, y 0.3..1.7, its face at z 2.54). The plate is
// lit much darker in the room than in the 2D images, so the lettering is
// light gold with a dark edge under it; at most two lines, as big as fits.
const PLAQUE_W = 3.0,
  PLAQUE_H = 1.25,
  PLAQUE_PX = 256;
const plaqueGeometry = new THREE.PlaneGeometry(PLAQUE_W, PLAQUE_H);
function plaqueMesh(piece) {
  const canvas = document.createElement("canvas");
  canvas.width = PLAQUE_PX;
  canvas.height = Math.round((PLAQUE_PX * PLAQUE_H) / PLAQUE_W);
  const ctx = canvas.getContext("2d");
  const lines = fitPlaqueText(ctx, pieceTitle(piece), canvas.width * 0.92, canvas.height * 0.86);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lineH = lines.size * 1.1;
  lines.text.forEach((line, i) => {
    const ty = canvas.height / 2 + (i - (lines.text.length - 1) / 2) * lineH;
    ctx.fillStyle = "rgba(20, 12, 0, 0.85)";
    ctx.fillText(line, canvas.width / 2, ty + 1.5);
    ctx.fillStyle = "#ecca7c";
    ctx.fillText(line, canvas.width / 2, ty);
  });
  const texture = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(plaqueGeometry, new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
  mesh.position.set(0.005, 1.0, 2.56);
  mesh.piece = piece;
  return mesh;
}

// The biggest font (and its one or two lines) that fits `title` in w x h;
// past the smallest, the second line ends in an ellipsis.
function fitPlaqueText(ctx, title, w, h) {
  const words = title.split(/\s+/);
  for (let size = Math.floor(h / 1.1); size >= 14; size -= 2) {
    ctx.font = `600 ${size}px Futura, "Trebuchet MS", sans-serif`;
    if (ctx.measureText(title).width <= w && size * 1.1 <= h) return { size, text: [title] };
    if (size * 2.2 > h) continue;
    const lines = wrapTwo(ctx, words, w);
    if (lines) return { size, text: lines };
  }
  const size = 14;
  ctx.font = `600 ${size}px Futura, "Trebuchet MS", sans-serif`;
  const [first, ...rest] = words;
  let second = rest.join(" ");
  while (second && ctx.measureText(second + "…").width > w) second = second.slice(0, -1);
  return { size, text: rest.length ? [first, second + "…"] : [first] };
}

// `words` split over two lines no wider than w, or null if they don't fit.
function wrapTwo(ctx, words, w) {
  for (let i = words.length - 1; i > 0; i--) {
    const a = words.slice(0, i).join(" "),
      b = words.slice(i).join(" ");
    if (ctx.measureText(a).width <= w && ctx.measureText(b).width <= w) return [a, b];
  }
  return null;
}

// GIFs and videos play their loop on the screens, but only the few nearest
// the player at a time, and none in 2D; until a loop first plays, its screen
// shows the thumbnail. Checked a few times a second from animate().
const MAX_SCREEN_VIDEOS = IS_MOBILE ? 3 : 6;
const SCREEN_VIDEO_RANGE = 30;
function updateScreenVideos() {
  let near = [];
  if (simulating && guy) {
    near = screenVideos
      .map((s) => ({ s, d: s.position.distanceTo(guy.position) }))
      .filter(({ d }) => d < SCREEN_VIDEO_RANGE)
      .sort((a, b) => a.d - b.d)
      .slice(0, MAX_SCREEN_VIDEOS)
      .map(({ s }) => s);
  }
  screenVideos.forEach((s) => {
    if (near.includes(s)) playScreenVideo(s);
    else if (s.video && !s.video.paused) s.video.pause();
  });
}

function playScreenVideo(s) {
  if (!s.video) {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.src = artUrl(s.piece.loop);
    // Same retry as the textures (hangArt), for a copy cached without CORS.
    video.addEventListener("error", () => (video.src = artUrl(s.piece.loop) + "?cors"), { once: true });
    video.addEventListener(
      "playing",
      () => {
        s.material.map = new THREE.VideoTexture(video);
        s.material.needsUpdate = true;
      },
      { once: true }
    );
    s.video = video;
  }
  if (s.video.paused) s.video.play().catch(() => {});
}

var displays = [];
function addDisplays(x, y, z) {
  var halfSize = 13;
  const positions = [
    new THREE.Vector3(x - halfSize, y, z - halfSize),
    new THREE.Vector3(x + halfSize, y, z - halfSize),
    new THREE.Vector3(x - halfSize, y, z + halfSize),
    new THREE.Vector3(x + halfSize, y, z + halfSize),
  ];

  return positions.map((pos) => {
    let newDisplay = display.clone();
    newDisplay.position.set(pos.x, pos.y, pos.z);
    newDisplay.lookAt(new THREE.Vector3(x, y, z));
    scene.add(newDisplay);
    displays.push(newDisplay);
    allObjects.push(newDisplay);
    addCameraBlocker(displayBox(), newDisplay);
    addDisplayBody(newDisplay);
    return newDisplay;
  });
}

// Displays are solid: a static box the size of the model, turned with it.
function addDisplayBody(display) {
  const box = displayBox();
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const center = box.getCenter(new THREE.Vector3()).applyMatrix4(display.matrixWorld);
  const body = new CANNON.Body({
    mass: 0,
    type: CANNON.Body.STATIC,
    position: new CANNON.Vec3(center.x, center.y, center.z),
  });
  body.addShape(new CANNON.Box(new CANNON.Vec3(half.x, half.y, half.z)));
  body.quaternion.set(display.quaternion.x, display.quaternion.y, display.quaternion.z, display.quaternion.w);
  world.addBody(body);
}

// The next four pieces, each in front of its own display, in addDisplays' order.
function hangRoomArt(roomDisplays, x, y, z) {
  const halfSize = 11.38;
  const height = y + 4.7;
  const positions = [
    new THREE.Vector3(x - halfSize, height, z - halfSize),
    new THREE.Vector3(x + halfSize, height, z - halfSize),
    new THREE.Vector3(x - halfSize, height, z + halfSize),
    new THREE.Vector3(x + halfSize, height, z + halfSize),
  ];
  roomDisplays.forEach((d, i) => {
    if (next3d < pieces.length) hangArt(pieces[next3d++], d, positions[i], x, y, z);
  });
}

const spawnedRooms = new Set();
const existingWalls = new Set();
var allObjects = [];
function createRoom(x, y, z, roomSize, doorWidth, doorHeight) {
  let newRoom = room.clone();
  newRoom.position.set(x, y, z);
  scene.add(newRoom);
  allObjects.push(newRoom);

  let roomX = Math.floor(x / roomSize);
  let roomZ = Math.floor(z / roomSize);
  spawnedRooms.add(roomKey(roomX, roomZ));

  hangRoomArt(addDisplays(x, y, z), x, y, z);
  addCameraBlockers(x, y, z);

  const thickness = 6;
  const halfRoomSize = roomSize / 2;
  const halfDoorWidth = doorWidth / 2;

  const positionsAndShapes = {
    front: {
      left: {
        position: `${
          x - halfRoomSize + (halfRoomSize - halfDoorWidth) / 2
        }_${y}_${z + halfRoomSize}`,
        size: [halfRoomSize - halfDoorWidth - thickness, roomSize, thickness],
      },
      right: {
        position: `${
          x + halfRoomSize - (halfRoomSize - halfDoorWidth) / 2
        }_${y}_${z + halfRoomSize}`,
        size: [halfRoomSize - halfDoorWidth - thickness, roomSize, thickness],
      },
    },
    back: {
      left: {
        position: `${
          x - halfRoomSize + (halfRoomSize - halfDoorWidth) / 2
        }_${y}_${z - halfRoomSize}`,
        size: [halfRoomSize - halfDoorWidth - thickness, roomSize, thickness],
      },
      right: {
        position: `${
          x + halfRoomSize - (halfRoomSize - halfDoorWidth) / 2
        }_${y}_${z - halfRoomSize}`,
        size: [halfRoomSize - halfDoorWidth - thickness, roomSize, thickness],
      },
    },
    right: {
      left: {
        position: `${x + halfRoomSize}_${y}_${
          z - halfRoomSize + (halfRoomSize - halfDoorWidth) / 2
        }`,
        size: [thickness, roomSize, halfRoomSize - halfDoorWidth - thickness],
      },
      right: {
        position: `${x + halfRoomSize}_${y}_${
          z + halfRoomSize - (halfRoomSize - halfDoorWidth) / 2
        }`,
        size: [thickness, roomSize, halfRoomSize - halfDoorWidth - thickness],
      },
    },
    left: {
      left: {
        position: `${x - halfRoomSize}_${y}_${
          z - halfRoomSize + (halfRoomSize - halfDoorWidth) / 2
        }`,
        size: [thickness, roomSize, halfRoomSize - halfDoorWidth - thickness],
      },
      right: {
        position: `${x - halfRoomSize}_${y}_${
          z + halfRoomSize - (halfRoomSize - halfDoorWidth) / 2
        }`,
        size: [thickness, roomSize, halfRoomSize - halfDoorWidth - thickness],
      },
    },
  };

  // Create each wall's collision boxes only if they don't exist
  Object.keys(positionsAndShapes).forEach((wallKey) => {
    const wall = positionsAndShapes[wallKey];
    Object.keys(wall).forEach((partKey) => {
      const part = wall[partKey];
      if (!existingWalls.has(part.position)) {
        existingWalls.add(part.position);
        const positionComponents = part.position.split("_").map(Number);
        let wallBody = new CANNON.Body({
          mass: 0,
          type: CANNON.Body.KINEMATIC,
          position: new CANNON.Vec3(...positionComponents),
        });
        const boxShape = new CANNON.Box(
          new CANNON.Vec3(...part.size.map((s) => s / 2))
        );
        wallBody.addShape(boxShape);
        world.addBody(wallBody);
      }
    });
  });
}

// CAMERA: no wall ever comes between the player and the camera. Each room's
// walls, the wall above its doorways and its doorway columns are boxes here,
// and so is each display, in its own turned frame of reference (displays
// are solid to the player too: addDisplayBody)
// (measured from gallery.glb: walls from 18 to 20 out from the middle, the
// doorway columns 3.16 to 6.85 along and 16.2 to 20 out, the wall above the
// doorway 11.1 up and as far out as the columns). Each frame
// the camera goes back out to the distance the player chose, then, if the
// line from the player's head to it crosses a box, comes in to just short of
// it, rising as it comes closer. Raycasting the room's own meshes each frame
// would be far too slow.
const cameraBlockers = [];
let cameraDistance = null;
const toCamera = new THREE.Vector3();
const blockerHit = new THREE.Vector3();
const cameraRay = new THREE.Ray();
const localRay = new THREE.Ray();
const localTarget = new THREE.Vector3();

// A box the camera can't see through: in world space, or in `object`'s own
// space when it's turned (a display).
function addCameraBlocker(box, object) {
  if (!object) return cameraBlockers.push({ box });
  object.updateMatrixWorld(true);
  cameraBlockers.push({ box, matrix: object.matrixWorld.clone(), inverse: object.matrixWorld.clone().invert() });
}

// The display model's bounds, unturned (it sits at the origin in gallery.glb).
let displayBounds;
function displayBox() {
  displayBounds = displayBounds || new THREE.Box3().setFromObject(display);
  return displayBounds;
}

function addCameraBlockers(x, y, z) {
  const wall = roomSize / 2,
    wallIn = 18,
    door = 3.16,
    column = 6.85,
    columnIn = 16.16,
    doorTop = 11.1;
  // A box in this room, given along and across one of its walls: `along` the
  // wall (x for the front and back, z for the sides) and `out` from the middle.
  const box = (side, axis, along0, along1, y0, y1, out0, out1) => {
    const [a0, a1, o0, o1] = [along0, along1, side * out0, side * out1];
    const min = [Math.min(a0, a1), y + y0, Math.min(o0, o1)];
    const max = [Math.max(a0, a1), y + y1, Math.max(o0, o1)];
    if (axis === "x") {
      addCameraBlocker(new THREE.Box3(new THREE.Vector3(x + min[0], min[1], z + min[2]), new THREE.Vector3(x + max[0], max[1], z + max[2])));
    } else {
      addCameraBlocker(new THREE.Box3(new THREE.Vector3(x + min[2], min[1], z + min[0]), new THREE.Vector3(x + max[2], max[1], z + max[0])));
    }
  };
  for (const side of [-1, 1]) {
    for (const axis of ["x", "z"]) {
      box(side, axis, -wall, -door, -2, 50, wallIn, wall);
      box(side, axis, door, wall, -2, 50, wallIn, wall);
      box(side, axis, -column, column, doorTop, 50, columnIn, wall);
      box(side, axis, -column, -door, -2, doorTop, columnIn, wall);
      box(side, axis, door, column, -2, doorTop, columnIn, wall);
    }
  }
}

function updateCamera() {
  const target = orbitControls.target;
  if (cameraDistance !== null) {
    toCamera.subVectors(camera.position, target).setLength(cameraDistance);
    camera.position.copy(target).add(toCamera);
  }
  orbitControls.update();
  toCamera.subVectors(camera.position, target);
  cameraDistance = toCamera.length();
  cameraRay.set(target, toCamera.normalize());
  let clear = cameraDistance;
  for (const { box, matrix, inverse } of cameraBlockers) {
    let ray = cameraRay;
    let from = target;
    if (inverse) {
      ray = localRay.copy(cameraRay).applyMatrix4(inverse);
      from = localTarget.copy(target).applyMatrix4(inverse);
    }
    if (box.containsPoint(from) || !ray.intersectBox(box, blockerHit)) continue;
    if (matrix) blockerHit.applyMatrix4(matrix);
    clear = Math.min(clear, blockerHit.distanceTo(target) - 0.6);
  }
  if (clear < cameraDistance) {
    // Pulled in close, it also rises to look down over the player's shoulder
    // rather than into their back (straight up, so still clear of the wall).
    const pulledTo = Math.max(1, clear);
    camera.position.copy(target).addScaledVector(toCamera, pulledTo);
    camera.position.y += Math.max(0, 5 - pulledTo) * 0.75;
    camera.lookAt(target);
  }
  fadePlayer(camera.position.distanceTo(target));
}

// With the camera squeezed in close, the player fades so they don't fill the
// view: fully there from 5 away, a quarter there at 2.
let playerMaterials = null;
function fadePlayer(distance) {
  if (!guy) return;
  if (!playerMaterials) {
    playerMaterials = [];
    guy.traverse((o) => {
      if (o.material) {
        o.material.transparent = true;
        playerMaterials.push(o.material);
      }
    });
  }
  const opacity = Math.min(1, Math.max(0.25, (distance - 2) / 3 * 0.75 + 0.25));
  playerMaterials.forEach((m) => {
    m.opacity = opacity;
    m.depthWrite = opacity === 1;
  });
}

function roomKey(x, z) {
  return `${x},${z}`;
}

function checkAndSpawnRoom(x, z, roomSize, doorWidth, doorHeight) {
  if (!spawnedRooms.has(roomKey(x, z)) && next3d < pieces.length) {
    createRoom(x * roomSize, 0, z * roomSize, roomSize, doorWidth, doorHeight);
  }
}

var currentPlayerRoomX = 0;
var currentPlayerRoomZ = 0;

function updatePlayerRoom(playerPosition) {
  let newRoomX = Math.floor(playerPosition.x / roomSize);
  let newRoomZ = Math.floor(playerPosition.z / roomSize);

  // Check if player has entered a new room
  if (newRoomX !== currentPlayerRoomX || newRoomZ !== currentPlayerRoomZ) {
    currentPlayerRoomX = newRoomX;
    currentPlayerRoomZ = newRoomZ;
    spawnAdjacentRooms(newRoomX, newRoomZ);
  }
}

function spawnAdjacentRooms(x, z) {
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      // Skip the current room
      if (dx !== 0 || dz !== 0) {
        checkAndSpawnRoom(
          x + dx,
          z + dz,
          roomSize,
          doorWidth,
          doorHeight
        );
      }
    }
  }
}

var mouse = {
  x: 0,
  y: 0,
};
// A tap or click on the scene picks a display only if the pointer barely
// moved, so ending a camera drag or swipe doesn't open one.
let pointerStart = null;
renderer.domElement.addEventListener("pointerdown", (event) => {
  pointerStart = { x: event.clientX, y: event.clientY };
});
renderer.domElement.addEventListener("pointerup", (event) => {
  const start = pointerStart;
  pointerStart = null;
  if (!start || currentView !== "3D") return;
  if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;

  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
  handleSceneClick();
});

function handleSceneClick() {
  raycaster.setFromCamera(mouse, camera);

  const allIntersects = raycaster.intersectObjects(allObjects, true);
  const displayIntersects = raycaster.intersectObjects(displays, true);

  // Only a display that isn't hidden behind something else.
  if (displayIntersects.length > 0) {
    const nearestDisplay = displayIntersects[0].object;
    if (allIntersects[0].object === nearestDisplay && nearestDisplay.piece) {
      openSplash(nearestDisplay.piece);
    }
  }
}

// KEYBOARD CONTROLS
const keysPressed = {};
document.addEventListener(
  "keydown",
  (event) => {
    if (currentView === "3D") keysPressed[event.key.toLowerCase()] = true;
  },
  false
);
document.addEventListener(
  "keyup",
  (event) => {
    keysPressed[event.key.toLowerCase()] = false;
  },
  false
);

// Let go of every key and the joystick, so nothing stays held down after
// switching views or leaving the window mid-press.
function releaseControls() {
  for (const key in keysPressed) keysPressed[key] = false;
  joyValues.forward = joyValues.backward = joyValues.left = joyValues.right = 0;
}
window.addEventListener("blur", releaseControls);

// JOYSTICK
var joyManager;
var joyValues = {
  backward: 0,
  forward: 0,
  right: 0,
  left: 0,
  tempVector: new THREE.Vector3(),
  upVector: new THREE.Vector3(0, 1, 0),
  tempVector: new THREE.Vector3(),
};

function addJoystick() {
  const options = {
    zone: document.getElementById("joystickWrapper"),
    size: window.innerWidth / 3,
    multitouch: true,
    maxNumberOfNipples: 2,
    mode: "static",
    restJoystick: true,
    shape: "circle",
    position: { top: "60px", left: "60px" },
    dynamicPage: true,
  };

  joyManager = nipplejs.create(options);

  joyManager["0"].on("move", function (evt, data) {
    const forward = data.vector.y;
    const turn = data.vector.x;

    if (forward > 0) {
      joyValues.backward = Math.abs(forward);
      joyValues.forward = 0;
    } else if (forward < 0) {
      joyValues.backward = 0;
      joyValues.forward = Math.abs(forward);
    }

    if (turn > 0) {
      joyValues.left = 0;
      joyValues.right = Math.abs(turn);
    } else if (turn < 0) {
      joyValues.left = Math.abs(turn);
      joyValues.right = 0;
    }
  });

  joyManager["0"].on("end", function (evt) {
    joyValues.forward = 0;
    joyValues.backward = 0;
    joyValues.left = 0;
    joyValues.right = 0;
  });
}

// ANIMATE
const clock = new THREE.Clock();
const timeStep = 1 / 60;
var simulating = true;
let frame = 0;
function animate() {
  if (simulating) {
    let mixerUpdateDelta = clock.getDelta();
    if (characterControls) {
      characterControls.update(
        mixerUpdateDelta,
        keysPressed,
        joyValues,
        IS_MOBILE
      );
      guy.position.copy(body.position);
      body.quaternion.copy(guy.quaternion);
      updatePlayerRoom(characterControls.model.position);
    }
    if (++frame % 20 === 0) updateScreenVideos();
    updateCamera();
    renderer.render(scene, camera);
    world.step(timeStep, mixerUpdateDelta);
  }
  requestAnimationFrame(animate);
}

document.body.appendChild(renderer.domElement);
THREE.DefaultLoadingManager.onLoad = () => {
  if (document.getElementById("loading")) {
    document.getElementById("loading").outerHTML = "";
  }
  if (IS_MOBILE) {
    addJoystick();
  }
  animate();
};

// RESIZE HANDLER
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);

  const slider = document.getElementById("sizeSlider");
  slider.max = Math.floor(staticWidth() / PIECE_FOOTPRINT);
  if (+slider.value > +slider.max) slider.value = slider.max;
  adjustImageSize(slider.value); // also refits the scrollbar
}
window.addEventListener("resize", onWindowResize);

function generateFloor() {
  // Ground Physics
  const groundMaterial = new CANNON.Material("ground");
  groundMaterial.friction = 0.3;
  const groundShape = new CANNON.Plane();
  const groundBody = new CANNON.Body({ mass: 0, material: groundMaterial });
  groundBody.addShape(groundShape);
  groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  groundBody.position.set(0, -1, 0);
  world.addBody(groundBody);
}

function light() {
  scene.add(new THREE.AmbientLight(0xffffff, 0.5));

  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(-60, 100, -10);
  scene.add(dirLight);
}

init();
