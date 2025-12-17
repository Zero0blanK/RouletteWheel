// API Base URL
const API_BASE = "http://localhost:8080";

// Current user state
let currentUser = null;

// Current pending bets (not yet spun)
let currentBets = [];

// Load current bets from localStorage
function loadCurrentBets() {
  const savedBets = localStorage.getItem("currentBets");
  if (savedBets) {
    try {
      currentBets = JSON.parse(savedBets);
      updateCurrentBetsDisplay();
    } catch (error) {
      console.error("Error loading current bets:", error);
      currentBets = [];
    }
  }
}

// Save current bets to localStorage
function saveCurrentBets() {
  localStorage.setItem("currentBets", JSON.stringify(currentBets));
}

// European Roulette wheel layout (37 numbers: 0-36)
const rouletteNumbers = [
  { num: 0, color: "green" },
  { num: 32, color: "red" },
  { num: 15, color: "black" },
  { num: 19, color: "red" },
  { num: 4, color: "black" },
  { num: 21, color: "red" },
  { num: 2, color: "black" },
  { num: 25, color: "red" },
  { num: 17, color: "black" },
  { num: 34, color: "red" },
  { num: 6, color: "black" },
  { num: 27, color: "red" },
  { num: 13, color: "black" },
  { num: 36, color: "red" },
  { num: 11, color: "black" },
  { num: 30, color: "red" },
  { num: 8, color: "black" },
  { num: 23, color: "red" },
  { num: 10, color: "black" },
  { num: 5, color: "red" },
  { num: 24, color: "black" },
  { num: 16, color: "red" },
  { num: 33, color: "black" },
  { num: 1, color: "red" },
  { num: 20, color: "black" },
  { num: 14, color: "red" },
  { num: 31, color: "black" },
  { num: 9, color: "red" },
  { num: 22, color: "black" },
  { num: 18, color: "red" },
  { num: 29, color: "black" },
  { num: 7, color: "red" },
  { num: 28, color: "black" },
  { num: 12, color: "red" },
  { num: 35, color: "black" },
  { num: 3, color: "red" },
  { num: 26, color: "black" },
];

// Konva elements
let stage, wheelLayer, labelsLayer, highlightLayer, ballLayer, pointerLayer;
let wheelGroup;
let labelsMap = {}; // { num: { text: Konva.Text, centerDeg } }
let ballGroup, ballCircle;
let highlightArc;
let cx = 0,
  cy = 0,
  outerRadius = 0,
  innerRadius = 0,
  segmentAngle = 0;

// Keep last container size so we can re-init on resize
let lastContainerSize = { width: 0, height: 0 };

// Debounce helper
function debounce(fn, delay) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), delay);
  };
}

function initWheel() {
  const container = document.getElementById("wheelInner");
  container.innerHTML = "y";

  const rect = container.getBoundingClientRect();
  const size = Math.min(Math.max(300, rect.width || 360), rect.height || 360);

  lastContainerSize = { width: size, height: size };

  if (stage) {
    try {
      stage.destroy();
    } catch (e) {
      // ignore
    }
  }

  stage = new Konva.Stage({
    container: "wheelInner",
    width: size,
    height: size,
  });

  // Layers
  wheelLayer = new Konva.Layer();
  highlightLayer = new Konva.Layer();
  labelsLayer = new Konva.Layer();
  ballLayer = new Konva.Layer();
  pointerLayer = new Konva.Layer();

  stage.add(wheelLayer);
  stage.add(highlightLayer);
  stage.add(labelsLayer);
  stage.add(ballLayer);
  stage.add(pointerLayer);

  cx = size / 2;
  cy = size / 2;
  outerRadius = size * 0.45;
  innerRadius = size * 0.2;
  segmentAngle = 360 / rouletteNumbers.length;

  // Wheel group (we rotate this)
  wheelGroup = new Konva.Group({ x: cx, y: cy, rotation: 0 });
  wheelLayer.add(wheelGroup);

  // Draw segments - precise arc geometry used (Konva.Arc)
  rouletteNumbers.forEach((item, index) => {
    const startDeg = -90 + index * segmentAngle;
    const color =
      item.color === "red"
        ? "#dc2626"
        : item.color === "black"
        ? "#111"
        : "#1db954";

    const arc = new Konva.Arc({
      x: 0,
      y: 0,
      innerRadius,
      outerRadius,
      angle: segmentAngle,
      rotation: startDeg,
      fill: color,
      stroke: "rgba(255,255,255,0.08)",
      strokeWidth: 1,
      listening: false,
    });
    wheelGroup.add(arc);

    // store center degree for this pocket (relative to wheel at rotation 0)
    const centerDeg = startDeg + segmentAngle / 2;

    // Create a label as absolute text (in labelsLayer) so we can position it by polar coords
    const labelRadius = (innerRadius + outerRadius) / 2;
    const angleRad = (centerDeg * Math.PI) / 180;
    const x = cx + Math.cos(angleRad) * labelRadius;
    const y = cy + Math.sin(angleRad) * labelRadius;

    const baseFill =
      item.color === "black"
        ? "#ffffff"
        : item.color === "red"
        ? "#ffe9e9"
        : "#eaffea";

    const text = new Konva.Text({
      x: x,
      y: y,
      text: String(item.num),
      fontSize: Math.max(11, Math.floor(size * 0.036)),
      fontStyle: "bold",
      fill: baseFill,
      shadowColor: "rgba(0,0,0,0.7)",
      shadowBlur: 4,
      shadowOffset: { x: 0, y: 1 },
      shadowOpacity: 0.7,
      align: "center",
      listening: false,
    });

    // center the text on that point
    // initial measurement - will adjust after adding to layer & drawing
    labelsLayer.add(text);
    stage.draw();
    text.offsetX(text.width() / 2);
    text.offsetY(text.height() / 2);

    labelsMap[item.num] = { text, centerDeg, baseFill };
  });

  // Center cap (so it appears above wheel)
  const centerCap = new Konva.Circle({
    x: cx,
    y: cy,
    radius: innerRadius * 0.75,
    fillLinearGradientStartPoint: { x: -innerRadius, y: -innerRadius },
    fillLinearGradientEndPoint: { x: innerRadius, y: innerRadius },
    fillLinearGradientColorStops: [0, "#fbbf24", 1, "#f59e0b"],
    stroke: "#1a1a2e",
    strokeWidth: 4,
    shadowColor: "rgba(0,0,0,0.6)",
    shadowBlur: 10,
    listening: false,
  });
  wheelLayer.add(centerCap);

  // Highlight arc for winner (overlay)
  highlightArc = new Konva.Arc({
    x: cx,
    y: cy,
    innerRadius: innerRadius - 4,
    outerRadius: outerRadius + 4,
    angle: segmentAngle,
    rotation: -90,
    fill: "rgba(251, 191, 36, 0.12)",
    stroke: "rgba(251, 191, 36, 0.95)",
    strokeWidth: 2,
    visible: false,
    listening: false,
  });
  highlightLayer.add(highlightArc);

  // Ball group and circular ball (ball orbits around center)
  ballGroup = new Konva.Group({ x: cx, y: cy, rotation: 0 });
  ballLayer.add(ballGroup);

  const ballRadius = Math.max(6, Math.floor(size * 0.018));
  const ballDistance = outerRadius - 6 - ballRadius;

  // ballCircle = new Konva.Circle({
  //   x: ballDistance,
  //   y: 0,
  //   radius: ballRadius,
  //   fill: "#f3f4f6",
  //   stroke: "#111",
  //   strokeWidth: 1,
  //   shadowColor: "rgba(0,0,0,0.6)",
  //   shadowBlur: 6,
  //   listening: false,
  // });
  // ballGroup.add(ballCircle);

  stage.draw();
}

// Recompute labels positions given current wheel rotation
function updateLabels() {
  if (!stage || !wheelGroup) return;
  const wheelRot = wheelGroup.rotation(); // degrees
  const labelRadius = (innerRadius + outerRadius) / 2;

  Object.values(labelsMap).forEach(({ text, centerDeg, baseFill }) => {
    // absolute angle of pocket center = centerDeg + wheel rotation
    const absDeg = centerDeg + wheelRot;
    const rad = (absDeg * Math.PI) / 180;
    const x = cx + Math.cos(rad) * labelRadius;
    const y = cy + Math.sin(rad) * labelRadius;

    // put label at x,y and keep it horizontal (readable)
    text.x(x);
    text.y(y);
    text.offsetX(text.width() / 2);
    text.offsetY(text.height() / 2);
    // keep label horizontal - but flip if upside down
    let textRotation = 0;
    // optionally flip if it would be upside down for better readability:
    // Pocket pointing downwards (absDeg between 90 and 270) -> flip text 180 deg
    const normalized = ((absDeg % 360) + 360) % 360;
    if (normalized > 90 && normalized < 270) {
      textRotation = 180;
    }
    text.rotation(textRotation);
    text.fill(baseFill);
  });
}

// Spin wheel animation (more realistic: separate wheel and ball animations using GSAP)
function spinWheelVisual(winningNumber, onFinish) {
  if (!stage || !wheelGroup) {
    initWheel();
  }

  // Reset styles
  Object.values(labelsMap).forEach(({ text, baseFill }) => {
    text.fill(baseFill);
    text.shadowColor("rgba(0,0,0,0.7)");
    text.shadowBlur(4);
    text.scale({ x: 1, y: 1 });
  });
  highlightArc.visible(false);
  stage.draw();

  const winningIndex = rouletteNumbers.findIndex(
    (n) => n.num === winningNumber
  );
  if (winningIndex < 0) {
    console.warn("Unknown winning number for visual spin:", winningNumber);
  }

  // Calculate wheel final rotation so that winning wedge center aligns at top (-90deg)
  const centerDeg = -90 + (winningIndex + 0.5) * segmentAngle;
  // wheelRotationFinal = -90 - centerDeg + k*360
  const extraSpins = 4 + Math.floor(Math.random() * 3); // 5-7
  const baseAlign = -90 - centerDeg;
  const finalWheelRotation = extraSpins * 360 + baseAlign;

  // Ball final absolute rotation (so ball sits at pointer -90)
  const ballJitter = (Math.random() - 0.5) * (segmentAngle * 0.4);
  // We'll allow the ball to make several revolutions before settling at -90 + jitter
  const ballExtraSpins = 5 + Math.floor(Math.random() * 4);
  const finalBallAbsoluteRotation = ballExtraSpins * 360 + (-90 + ballJitter);

  // Starting rotations
  const currentWheelRotation = wheelGroup.rotation() || 0;
  const currentBallRotation = ballGroup.rotation() || 0;

  // Disable spin button until finished
  const spinButton = document.getElementById("spinWheel");
  spinButton.disabled = true;
  spinButton.textContent = "Spinning...";

  // GSAP timeline
  const tl = gsap.timeline({
    onUpdate: () => {
      // Update label positions each frame so they follow pockets but stay horizontal
      updateLabels();

      // Keep highlight arc aligned with the pocket absolute start
      // startDeg (pocket start relative to wheel) = -90 + index * segmentAngle
      const startDeg = -90 + winningIndex * segmentAngle;
      highlightArc.rotation(startDeg + wheelGroup.rotation());
      stage.batchDraw();
    },
    onComplete: () => {
      // final highlight positioning (redundant but safe)
      const startDeg = -90 + winningIndex * segmentAngle;
      highlightArc.rotation(startDeg + wheelGroup.rotation());
      highlightArc.visible(true);

      // Glow winning label
      const winnerLabelObj = labelsMap[winningNumber];
      if (winnerLabelObj && winnerLabelObj.text) {
        const winnerLabel = winnerLabelObj.text;
        winnerLabel.fill("#ffffff");
        winnerLabel.shadowColor("rgba(255,255,255,1)");
        winnerLabel.shadowBlur(18);
        winnerLabel.scale({ x: 1.08, y: 1.08 });
        setTimeout(() => {
          winnerLabel.scale({ x: 1, y: 1 });
          stage.batchDraw();
        }, 1000);
      }

      // Re-enable button
      spinButton.disabled = false;
      spinButton.textContent = "🎡 Spin";
      if (onFinish) onFinish();
    },
  });

  // Ball quick spin opposite direction, then slow towards final absolute rotation
  tl.to(ballGroup, {
    rotation: currentBallRotation - 360 * (3 + Math.random() * 3),
    duration: 1.0,
    ease: "power2.out",
  });

  // Wheel spin (long)
  tl.to(
    wheelGroup,
    {
      rotation: currentWheelRotation + finalWheelRotation,
      duration: 5.2,
      ease: "power4.out",
    },
    0
  ); // start together

  // Ball slow landing to exact absolute final rotation (absolute value)
  tl.to(
    ballGroup,
    {
      rotation: finalBallAbsoluteRotation,
      duration: 4.8,
      ease: "power3.inOut",
    },
    0.6
  ); // start shortly after

  // small bounce/nudge for realism
  tl.to(ballGroup, {
    rotation: finalBallAbsoluteRotation + (Math.random() - 0.5) * 4,
    duration: 0.6,
    ease: "elastic.out(1, 0.6)",
  });

  // ensure labels updated once more at the end
  tl.call(() => {
    updateLabels();
    stage.batchDraw();
  });
}

// Helper wrapper called by UI when server returns result
function animateAndShowResult(resultObj, callbackAfter) {
  // resultObj should have: result.number, result.color, is_winner, payout, processed_bets
  const winningNumber = resultObj.result.number;
  spinWheelVisual(winningNumber, () => {
    // show textual result after animation
    const resultDiv = document.getElementById("result");
    let resultText = `Winning Number: ${resultObj.result.number} (${resultObj.result.color})`;
    let className = "result-display";

    if (resultObj.processed_bets && resultObj.processed_bets.length > 0) {
      const winners = resultObj.processed_bets.filter((b) => b.is_winner);
      resultText += `\n\nBets: ${resultObj.processed_bets.length} | Winners: ${winners.length}`;
    }

    if (resultObj.is_winner) {
      resultText += `\n🎉 You won $${resultObj.payout.toFixed(2)}!`;
      className += " winner";
    } else {
      resultText += `\n😢 Better luck next time!`;
    }

    if (resultObj.result.color === "black") {
      className += " black";
    } else if (resultObj.result.color === "red") {
      className += " red";
    }
    resultDiv.className = className;
    resultDiv.textContent = resultText;

    if (callbackAfter) callbackAfter();
  });
}

// Initialize on page load
window.onload = function () {
  initWheel();
  // initial label layout
  updateLabels();
  checkAuthState();
  loadCurrentBets();
};

// Resize handling
window.addEventListener(
  "resize",
  debounce(() => {
    const container = document.getElementById("wheelInner");
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const size = Math.min(Math.max(300, rect.width || 360), rect.height || 360);
    if (!lastContainerSize || Math.abs(lastContainerSize.width - size) > 10) {
      initWheel();
      updateLabels();
    }
  }, 150)
);

// --- Auth, bets, cash-in, balance, etc. (unchanged logic as before) ---

function showLogin() {
  document.getElementById("loginForm").style.display = "block";
  document.getElementById("registerForm").style.display = "none";
  document.querySelectorAll(".tab-button")[0].classList.add("active");
  document.querySelectorAll(".tab-button")[1].classList.remove("active");
  clearErrors();
}

function showRegister() {
  document.getElementById("loginForm").style.display = "none";
  document.getElementById("registerForm").style.display = "block";
  document.querySelectorAll(".tab-button")[0].classList.remove("active");
  document.querySelectorAll(".tab-button")[1].classList.add("active");
  clearErrors();
}

function clearErrors() {
  document.getElementById("authError").textContent = "";
  document.getElementById("authError").classList.remove("show");
  document.getElementById("registerError").textContent = "";
  document.getElementById("registerError").classList.remove("show");
}

async function login() {
  const username = document.getElementById("loginUsername").value;
  const password = document.getElementById("loginPassword").value;

  if (!username || !password) {
    showError("authError", "Please enter username and password");
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username, password }),
    });

    const data = await response.json();

    if (response.ok) {
      currentUser = data;
      localStorage.setItem("currentUser", JSON.stringify(currentUser));
      showGameSection();
      fetchBalance();
      fetchBetHistory();
    } else {
      showError("authError", data.error || "Invalid credentials");
    }
  } catch (error) {
    showError("authError", "Connection error. Please try again.");
    console.error("Login error:", error);
  }
}

async function register() {
  const username = document.getElementById("registerUsername").value;
  const password = document.getElementById("registerPassword").value;

  if (!username || !password) {
    showError("registerError", "Please enter username and password");
    return;
  }

  if (password.length < 6) {
    showError("registerError", "Password must be at least 6 characters");
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username, password }),
    });

    const data = await response.json();

    if (response.ok) {
      showError(
        "registerError",
        "Registration successful! Please login.",
        "success"
      );
      setTimeout(() => {
        showLogin();
        document.getElementById("loginUsername").value = username;
      }, 1500);
    } else {
      showError("registerError", data.error || "Registration failed");
    }
  } catch (error) {
    showError("registerError", "Connection error. Please try again.");
    console.error("Register error:", error);
  }
}

function showError(elementId, message, type = "error") {
  const errorElement = document.getElementById(elementId);
  errorElement.textContent = message;
  errorElement.classList.add("show");
  if (type === "success") {
    errorElement.style.color = "#4ade80";
  } else {
    errorElement.style.color = "#ff6b6b";
  }
}

function logout() {
  currentUser = null;
  currentBets = [];
  localStorage.removeItem("currentUser");
  localStorage.removeItem("currentBets");
  document.getElementById("authSection").style.display = "block";
  document.getElementById("gameSection").style.display = "none";
  document.getElementById("loginUsername").value = "";
  document.getElementById("loginPassword").value = "";
  document.getElementById("registerUsername").value = "";
  document.getElementById("registerPassword").value = "";
  clearErrors();
  updateCurrentBetsDisplay();
}

function checkAuthState() {
  const savedUser = localStorage.getItem("currentUser");
  if (savedUser) {
    try {
      currentUser = JSON.parse(savedUser);
      showGameSection();
      fetchBalance();
      fetchBetHistory();
    } catch (e) {
      localStorage.removeItem("currentUser");
    }
  }
}

function showGameSection() {
  document.getElementById("authSection").style.display = "none";
  document.getElementById("gameSection").style.display = "block";
  if (currentUser) {
    document.getElementById(
      "usernameDisplay"
    ).textContent = `Welcome, ${currentUser.username}!`;
  }
}

// Bet Functions
function updateBetValueOptions() {
  const betType = document.getElementById("betType").value;
  const betValueSelect = document.getElementById("betValue");
  betValueSelect.innerHTML = "";

  if (betType === "color") {
    betValueSelect.innerHTML = `
      <option value="red">Red</option>
      <option value="black">Black</option>
    `;
  } else if (betType === "number") {
    let options = '<option value="0">0 (Green)</option>';
    for (let i = 1; i <= 36; i++) {
      const numData = rouletteNumbers.find((n) => n.num === i);
      const colorLabel = numData ? ` (${numData.color})` : "";
      options += `<option value="${i}">${i}${colorLabel}</option>`;
    }
    betValueSelect.innerHTML = options;
  } else if (betType === "oddEven") {
    betValueSelect.innerHTML = `
      <option value="odd">Odd</option>
      <option value="even">Even</option>
    `;
  }
}

// Handle Bet Submission
document.getElementById("betForm").onsubmit = async function (event) {
  event.preventDefault();

  if (!currentUser) {
    alert("Please login first");
    return;
  }

  const betAmount = parseFloat(document.getElementById("betAmount").value);
  const betType = document.getElementById("betType").value;
  const betValue = document.getElementById("betValue").value;

  if (betAmount <= 0) {
    alert("Bet amount must be greater than 0");
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE}/place-bet?user_id=${currentUser.id}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: betAmount,
          type: betType,
          value: betValue,
        }),
      }
    );

    const data = await response.json();

    if (response.ok) {
      // Add bet to current bets array
      currentBets.push({
        betId: data.bet_id,
        betType: betType,
        betValue: betValue,
        amount: betAmount,
      });

      saveCurrentBets();
      updateCurrentBetsDisplay();
      alert("Bet placed successfully!");
      document.getElementById("betForm").reset();
      updateBetValueOptions();
      fetchBalance();
    } else {
      alert(data.error || "Failed to place bet");
    }
  } catch (error) {
    alert("Connection error. Please try again.");
    console.error("Place bet error:", error);
  }
};

// Spin Wheel Function (calls server then animates)
document.getElementById("spinWheel").onclick = async function () {
  if (!currentUser) {
    alert("Please login first");
    return;
  }

  if (currentBets.length === 0) {
    alert("Please place at least one bet first");
    return;
  }

  const spinButton = document.getElementById("spinWheel");
  spinButton.disabled = true;
  spinButton.textContent = "Spinning...";

  try {
    const response = await fetch(
      `${API_BASE}/spin-wheel?user_id=${currentUser.id}`,
      {
        method: "POST",
      }
    );

    const data = await response.json();

    if (response.ok) {
      // animate with the server result; the animation will re-enable the button
      animateAndShowResult(data, () => {
        // Clear current bets after spin
        currentBets = [];
        saveCurrentBets();
        updateCurrentBetsDisplay();
        fetchBalance();
        fetchBetHistory();
      });
    } else {
      alert(data.error || "Failed to spin wheel");
      spinButton.disabled = false;
      spinButton.textContent = "🎡 Spin";
    }
  } catch (error) {
    alert("Connection error. Please try again.");
    console.error("Spin wheel error:", error);
    spinButton.disabled = false;
    spinButton.textContent = "🎡 Spin";
  }
};

// Update current bets display
function updateCurrentBetsDisplay() {
  const section = document.getElementById("currentBetsSection");
  const list = document.getElementById("currentBetsList");
  const totalElement = document.getElementById("totalWagered");

  if (currentBets.length === 0) {
    section.style.display = "none";
    return;
  }

  section.style.display = "block";
  list.innerHTML = "";

  let total = 0;
  currentBets.forEach((bet) => {
    total += bet.amount;
    const betItem = document.createElement("div");
    betItem.className = "current-bet-item";

    let displayValue = bet.betValue;
    if (bet.betType === "color") {
      displayValue =
        bet.betValue.charAt(0).toUpperCase() + bet.betValue.slice(1);
    } else if (bet.betType === "oddEven") {
      displayValue =
        bet.betValue.charAt(0).toUpperCase() + bet.betValue.slice(1);
    }

    betItem.innerHTML = `
      <div class="current-bet-info">
        <span class="current-bet-type">${bet.betType}</span>
        <span class="current-bet-value">${displayValue}</span>
      </div>
      <span class="current-bet-amount">$${bet.amount.toFixed(2)}</span>
    `;
    list.appendChild(betItem);
  });

  totalElement.textContent = total.toFixed(2);
}

// Cash In Functions
function showCashInModal() {
  document.getElementById("cashInModal").style.display = "block";
  document.getElementById("cashInAmount").value = "";
  document.getElementById("cashInError").textContent = "";
  document.getElementById("cashInError").classList.remove("show");
}

function closeCashInModal() {
  document.getElementById("cashInModal").style.display = "none";
  document.getElementById("cashInForm").reset();
  document.getElementById("cashInError").textContent = "";
  document.getElementById("cashInError").classList.remove("show");
}

// Withdraw Functions
function showWithdrawModal() {
  document.getElementById("withdrawModal").style.display = "block";
  document.getElementById("withdrawAmount").value = "";
  document.getElementById("withdrawError").textContent = "";
  document.getElementById("withdrawError").classList.remove("show");
}

function closeWithdrawModal() {
  document.getElementById("withdrawModal").style.display = "none";
  document.getElementById("withdrawForm").reset();
  document.getElementById("withdrawError").textContent = "";
  document.getElementById("withdrawError").classList.remove("show");
}

// Handle Cash In Form Submission
const cashInForm = document.getElementById("cashInForm");
if (cashInForm) {
  cashInForm.onsubmit = async function (event) {
    event.preventDefault();

    if (!currentUser) {
      alert("Please login first");
      return;
    }

    const amount = parseFloat(document.getElementById("cashInAmount").value);
    const errorElement = document.getElementById("cashInError");

    if (amount <= 0) {
      errorElement.textContent = "Amount must be greater than 0";
      errorElement.classList.add("show");
      return;
    }

    if (amount > 10000) {
      errorElement.textContent = "Maximum cash in amount is $10,000";
      errorElement.classList.add("show");
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE}/cash-in?user_id=${currentUser.id}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ amount: amount }),
        }
      );

      let data;
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await response.json();
      } else {
        const text = await response.text();
        data = { error: text || "Failed to add funds" };
      }

      if (response.ok) {
        alert(`Successfully added $${amount.toFixed(2)} to your account!`);
        closeCashInModal();
        fetchBalance();
      } else {
        const errorMsg =
          data.error ||
          data.message ||
          `Error: ${response.status} ${response.statusText}`;
        errorElement.textContent = errorMsg;
        errorElement.classList.add("show");
        console.error("Cash in error:", data);
      }
    } catch (error) {
      errorElement.textContent = `Connection error: ${error.message}. Please check if the server is running.`;
      errorElement.classList.add("show");
      console.error("Cash in error:", error);
    }
  };
}

// Handle Withdraw Form Submission
const withdrawForm = document.getElementById("withdrawForm");
if (withdrawForm) {
  withdrawForm.onsubmit = async function (event) {
    event.preventDefault();

    if (!currentUser) {
      showError("withdrawError", "Please login first");
      return;
    }

    const amount = parseFloat(document.getElementById("withdrawAmount").value);
    const errorElement = document.getElementById("withdrawError");

    if (amount <= 0) {
      errorElement.textContent = "Amount must be positive";
      errorElement.classList.add("show");
      return;
    }

    // Fetch current balance from server before validating
    try {
      const balanceResponse = await fetch(
        `${API_BASE}/balance?user_id=${currentUser.id}`
      );
      const balanceData = await balanceResponse.json();

      if (balanceResponse.ok) {
        currentUser.balance = balanceData.balance;
        document.getElementById("userBalance").textContent =
          currentUser.balance.toFixed(2);
      }
    } catch (error) {
      console.error("Error fetching balance:", error);
    }

    if (amount > currentUser.balance) {
      errorElement.textContent = `Insufficient balance. Current balance: $${currentUser.balance.toFixed(
        2
      )}`;
      errorElement.classList.add("show");
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE}/cash-out?user_id=${currentUser.id}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ amount }),
        }
      );

      let data;
      try {
        data = await response.json();
      } catch {
        const text = await response.text();
        data = { error: text || "Failed to withdraw funds" };
      }

      if (response.ok) {
        alert(`Successfully withdrew $${amount.toFixed(2)} from your account!`);
        closeWithdrawModal();
        fetchBalance();
      } else {
        const errorMsg =
          data.error ||
          data.message ||
          `Error: ${response.status} ${response.statusText}`;
        errorElement.textContent = errorMsg;
        errorElement.classList.add("show");
        console.error("Withdrawal error:", data);
      }
    } catch (error) {
      errorElement.textContent = `Connection error: ${error.message}. Please check if the server is running.`;
      errorElement.classList.add("show");
      console.error("Withdrawal error:", error);
    }
  };
}

// Close modal when clicking outside of it
window.onclick = function (event) {
  const cashInModal = document.getElementById("cashInModal");
  const withdrawModal = document.getElementById("withdrawModal");
  if (event.target == cashInModal) {
    closeCashInModal();
  } else if (event.target == withdrawModal) {
    closeWithdrawModal();
  }
};

// Fetch Balance
async function fetchBalance() {
  if (!currentUser) return;

  try {
    const response = await fetch(
      `${API_BASE}/balance?user_id=${currentUser.id}`
    );
    const data = await response.json();

    if (response.ok) {
      document.getElementById("userBalance").textContent =
        data.balance.toFixed(2);
    }
  } catch (error) {
    console.error("Fetch balance error:", error);
  }
}

// Fetch Bet History
async function fetchBetHistory() {
  if (!currentUser) return;

  try {
    const response = await fetch(`${API_BASE}/bets?user_id=${currentUser.id}`);
    const bets = await response.json();

    if (response.ok) {
      const historyDiv = document.getElementById("betHistory");
      historyDiv.innerHTML = "";

      if (bets.length === 0) {
        historyDiv.innerHTML = "<p>No bets yet. Place your first bet!</p>";
        return;
      }

      bets.forEach((bet) => {
        const betItem = document.createElement("div");
        betItem.className = "bet-item";

        let statusText = "Pending";
        let statusClass = "pending";

        if (bet.is_winner === true) {
          statusText = "Winner";
          statusClass = "winner";
          betItem.classList.add("winner");
        } else if (bet.is_winner === false) {
          statusText = "Lost";
          statusClass = "loser";
          betItem.classList.add("loser");
        }

        const betInfo = `
          <div class="bet-item-info">
            <strong>${bet.bet_type}</strong>: ${
          bet.bet_value
        } - $${bet.amount.toFixed(2)}
            ${bet.result ? ` | Result: ${bet.result}` : ""}
          </div>
          <div class="bet-item-status ${statusClass}">${statusText}</div>
        `;

        betItem.innerHTML = betInfo;
        historyDiv.appendChild(betItem);
      });
    }
  } catch (error) {
    console.error("Fetch bet history error:", error);
  }
}

// Initialize bet value options
updateBetValueOptions();
