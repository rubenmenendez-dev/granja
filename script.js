const scene = document.querySelector("#scene");
const locationTitle = document.querySelector("#locationTitle");
const actionText = document.querySelector("#actionText");
const actionButton = document.querySelector("#actionButton");
const sidePanel = document.querySelector(".side-panel");
const toast = document.querySelector("#toast");
const coinsLabel = document.querySelector("#coins");
const energyLabel = document.querySelector("#energy");
const taskCount = document.querySelector("#taskCount");

let coins = 240;
let energy = 100;
let toastTimer;

const zoneTitles = {
  Casa: "Casa principal",
  Huerto: "Huerto familiar",
  Establo: "Establo",
  Gallinero: "Gallinero"
};

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1800);
}

function selectLocation(location, action) {
  scene.dataset.view = location;
  locationTitle.textContent = zoneTitles[location] || location;
  actionText.textContent = action;
  actionButton.dataset.location = location;
  actionButton.dataset.action = action;

  document.querySelectorAll(".location").forEach((button) => {
    button.classList.toggle("active", button.dataset.location === location);
  });
  document.querySelectorAll(".map-building").forEach((button) => {
    button.classList.toggle("selected", button.dataset.location === location);
  });
  showToast(`Zona: ${zoneTitles[location]}`);
}

document.querySelectorAll("[data-location]").forEach((button) => {
  button.addEventListener("click", () => selectLocation(button.dataset.location, button.dataset.action));
});

actionButton.addEventListener("click", () => {
  if (energy < 5) {
    showToast("No queda suficiente energía");
    return;
  }

  energy -= 5;
  energyLabel.textContent = energy;

  const location = actionButton.dataset.location;
  if (location === "Gallinero") {
    document.querySelector("#eggTask").checked = true;
    coins += 20;
  } else if (location === "Huerto") {
    document.querySelector("#gardenTask").checked = true;
    coins += 15;
  } else {
    coins += 5;
  }

  coinsLabel.textContent = coins;
  updateTasks();
  showToast(`${actionButton.dataset.action}: +${location === "Gallinero" ? 20 : location === "Huerto" ? 15 : 5} monedas`);
});

function updateTasks() {
  const tasks = [...document.querySelectorAll(".task input")];
  const completed = tasks.filter((input) => input.checked).length;
  taskCount.textContent = `${completed}/3`;
  tasks.forEach((input) => input.closest(".task").classList.toggle("done", input.checked));
}

document.querySelectorAll(".task input").forEach((input) => {
  input.addEventListener("change", updateTasks);
});

document.querySelector("#mobileMap").addEventListener("click", () => sidePanel.classList.add("open"));
document.querySelector("#panelClose").addEventListener("click", () => sidePanel.classList.remove("open"));
updateTasks();
