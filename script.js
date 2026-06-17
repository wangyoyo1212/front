const STORAGE_KEY = "wheel_history";
const MAX_HISTORY = 10;

const SECTOR_COLORS = [
  "#e74c3c", "#3498db", "#2ecc71", "#f39c12",
  "#9b59b6", "#1abc9c", "#e67e22", "#2980b9",
  "#27ae60", "#d35400", "#8e44ad", "#16a085",
];

const DEFAULT_PRIZES = [
  "一等奖", "二等奖", "三等奖", "谢谢参与",
  "幸运奖", "再来一次",
];

let prizes = [...DEFAULT_PRIZES];
let currentAngle = 0;
let isSpinning = false;
let animationId = null;

const canvas = document.getElementById("wheelCanvas");
const ctx = canvas.getContext("2d");
const spinBtn = document.getElementById("spinBtn");
const durationInput = document.getElementById("durationInput");
const prizeListEl = document.getElementById("prizeList");
const addPrizeBtn = document.getElementById("addPrizeBtn");
const historyListEl = document.getElementById("historyList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const resultModal = document.getElementById("resultModal");
const resultText = document.getElementById("resultText");
const closeModalBtn = document.getElementById("closeModalBtn");

function initCanvas() {
  const wrapper = canvas.parentElement;
  const size = wrapper.clientWidth;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  canvas.style.width = size + "px";
  canvas.style.height = size + "px";
  ctx.scale(dpr, dpr);
}

function drawWheel(rotation = 0) {
  const size = canvas.clientWidth;
  const center = size / 2;
  const radius = center - 4;
  const sectorAngle = (2 * Math.PI) / prizes.length;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(center, center);
  ctx.rotate(rotation);

  prizes.forEach((prize, i) => {
    const startAngle = i * sectorAngle;
    const endAngle = startAngle + sectorAngle;

    // 绘制扇区
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, startAngle, endAngle);
    ctx.closePath();
    ctx.fillStyle = SECTOR_COLORS[i % SECTOR_COLORS.length];
    ctx.fill();

    // 扇区边框
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.stroke();

    // 绘制文字
    ctx.save();
    ctx.rotate(startAngle + sectorAngle / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${Math.max(12, Math.min(16, radius / prizes.length * 0.9))}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 3;

    const textRadius = radius * 0.65;
    const maxChars = Math.floor(radius / (prizes.length > 8 ? 8 : 10));
    const displayText = prize.length > maxChars ? prize.slice(0, maxChars) + "…" : prize;
    ctx.fillText(displayText, textRadius, 0);
    ctx.shadowBlur = 0;
    ctx.restore();
  });

  // 中心装饰圆
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.15, 0, 2 * Math.PI);
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.fill();

  ctx.restore();
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function spin() {
  if (isSpinning || prizes.length < 2) return;

  const duration = Math.max(1000, Math.min(10000, parseInt(durationInput.value) || 3000));
  isSpinning = true;
  spinBtn.disabled = true;
  spinBtn.textContent = "转动中";

  // 随机目标角度：至少转5圈 + 随机偏移
  const extraRotations = 5 + Math.random() * 3;
  const targetSector = Math.random() * 360;
  const totalRotation = extraRotations * 360 + targetSector;
  const targetAngleRad = (totalRotation * Math.PI) / 180;

  const startAngle = currentAngle;
  const startTime = performance.now();

  function animate(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easedProgress = easeOutCubic(progress);

    currentAngle = startAngle + targetAngleRad * easedProgress;
    drawWheel(currentAngle);

    if (progress < 1) {
      animationId = requestAnimationFrame(animate);
    } else {
      // 精确停止
      currentAngle = startAngle + targetAngleRad;
      drawWheel(currentAngle);
      isSpinning = false;
      spinBtn.disabled = false;
      spinBtn.textContent = "开始";

      const result = getWinnerResult(currentAngle);
      showResult(result);
      addHistory(result);
    }
  }

  animationId = requestAnimationFrame(animate);
}

function getWinnerResult(angle) {
  const sectorAngle = (2 * Math.PI) / prizes.length;
  // 指针在顶部（-π/2方向），计算指针对应的扇区
  const pointerAngle = (-Math.PI / 2 - angle) % (2 * Math.PI);
  const normalizedAngle = ((pointerAngle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const index = Math.floor(normalizedAngle / sectorAngle);
  return prizes[index % prizes.length];
}

function showResult(result) {
  resultText.textContent = result;
  resultModal.classList.remove("hidden");
}

function closeModal() {
  resultModal.classList.add("hidden");
}

function addHistory(result) {
  const history = getHistory();
  history.unshift({
    result,
    timestamp: Date.now(),
  });
  if (history.length > MAX_HISTORY) {
    history.length = MAX_HISTORY;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  renderHistory();
}

function getHistory() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function renderHistory() {
  const history = getHistory();
  if (history.length === 0) {
    historyListEl.innerHTML = '<p class="empty-tip">暂无抽奖记录</p>';
    return;
  }
  historyListEl.innerHTML = history.map((item) => {
    const date = new Date(item.timestamp);
    const timeStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}:${String(date.getSeconds()).padStart(2, "0")}`;
    return `<div class="history-item">
      <span class="history-result">${escapeHtml(item.result)}</span>
      <span class="history-time">${timeStr}</span>
    </div>`;
  }).join("");
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function renderPrizeList() {
  prizeListEl.innerHTML = prizes.map((prize, i) => {
    const color = SECTOR_COLORS[i % SECTOR_COLORS.length];
    return `<div class="prize-item">
      <span class="color-dot" style="background:${color}"></span>
      <input type="text" value="${escapeHtml(prize)}" data-index="${i}" class="prize-input">
      <button class="btn-remove" data-index="${i}" title="删除">&times;</button>
    </div>`;
  }).join("");

  // 绑定输入事件
  prizeListEl.querySelectorAll(".prize-input").forEach((input) => {
    input.addEventListener("change", (e) => {
      const idx = parseInt(e.target.dataset.index, 10);
      const val = e.target.value.trim();
      if (val) {
        prizes[idx] = val;
      } else {
        e.target.value = prizes[idx];
      }
      drawWheel(currentAngle);
    });
  });

  // 绑定删除事件
  prizeListEl.querySelectorAll(".btn-remove").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      if (prizes.length <= 2) return;
      const idx = parseInt(e.target.dataset.index, 10);
      prizes.splice(idx, 1);
      renderPrizeList();
      drawWheel(currentAngle);
    });
  });
}

function addPrize() {
  if (prizes.length >= 12) return;
  prizes.push(`奖品${prizes.length + 1}`);
  renderPrizeList();
  drawWheel(currentAngle);
}

function clearHistory() {
  localStorage.removeItem(STORAGE_KEY);
  renderHistory();
}

// 事件绑定
spinBtn.addEventListener("click", spin);
addPrizeBtn.addEventListener("click", addPrize);
clearHistoryBtn.addEventListener("click", clearHistory);
closeModalBtn.addEventListener("click", closeModal);
resultModal.querySelector(".modal-overlay").addEventListener("click", closeModal);

durationInput.addEventListener("change", () => {
  let val = parseInt(durationInput.value, 10);
  if (isNaN(val) || val < 1000) val = 1000;
  if (val > 10000) val = 10000;
  durationInput.value = val;
});

// 键盘关闭弹窗
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !resultModal.classList.contains("hidden")) {
    closeModal();
  }
});

// 窗口大小变化时重绘
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    initCanvas();
    drawWheel(currentAngle);
  }, 150);
});

// 初始化
function init() {
  initCanvas();
  drawWheel(currentAngle);
  renderPrizeList();
  renderHistory();
}

init();
