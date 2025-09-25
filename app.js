// ==== Firebase Config (replace with your project config) ====
const firebaseConfig = {
  apiKey: "AIzaSyB7VYV0QCo3R6UXvEns9JFQz_XrouVId1I",
  authDomain: "scribbles-6288b.firebaseapp.com",
  projectId: "scribbles-6288b",
  storageBucket: "scribbles-6288b.firebasestorage.app",
  messagingSenderId: "335644628692",
  appId: "1:335644628692:web:5ff532eb881bb169258d41",
  measurementId: "G-DFLJQGSXKF"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// ==== Auth Elements ====
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const appDiv = document.getElementById("app");
const authSection = document.getElementById("auth-section");
let currentUser = null;

loginBtn.addEventListener("click", () => {
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider);
});

logoutBtn.addEventListener("click", () => auth.signOut());

auth.onAuthStateChanged(user => {
  if (user) {
    currentUser = user;
    appDiv.style.display = "block";
    logoutBtn.style.display = "inline-block";
    loginBtn.style.display = "none";
  } else {
    currentUser = null;
    appDiv.style.display = "none";
    logoutBtn.style.display = "none";
    loginBtn.style.display = "inline-block";
  }
});

// ==== Tabs ====
const tabBtns = document.querySelectorAll(".tab-btn");
const tabs = document.querySelectorAll(".tab");

tabBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    tabs.forEach(t => t.classList.remove("active"));
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

// ==== Add Expense ====
const saveExpenseBtn = document.getElementById("saveExpense");
saveExpenseBtn.addEventListener("click", async () => {
  if (!currentUser) return;
  const amount = document.getElementById("amount").value;
  const category = document.getElementById("category").value;
  const notes = document.getElementById("notes").value;

  if (!amount || !category) return;

  await db.collection("users").doc(currentUser.uid).collection("expenses").add({
    amount: Number(amount),
    category,
    notes,
    date: new Date()
  });

  document.getElementById("amount").value = "";
  document.getElementById("category").value = "";
  document.getElementById("notes").value = "";
});

// ==== Report ====
const filterBtn = document.getElementById("filterBtn");
const reportSummary = document.getElementById("reportSummary");
const expenseChart = document.getElementById("expenseChart");
let chartInstance = null;

filterBtn.addEventListener("click", async () => {
  if (!currentUser) return;
  const fromDate = document.getElementById("fromDate").value ? new Date(document.getElementById("fromDate").value) : new Date("2000-01-01");
  const toDate = document.getElementById("toDate").value ? new Date(document.getElementById("toDate").value) : new Date();

  const snapshot = await db.collection("users").doc(currentUser.uid).collection("expenses")
    .where("date", ">=", fromDate).where("date", "<=", toDate).get();

  const data = {};
  let total = 0;
  snapshot.forEach(doc => {
    const exp = doc.data();
    total += exp.amount;
    data[exp.category] = (data[exp.category] || 0) + exp.amount;
  });

  const categories = Object.keys(data);
  const values = Object.values(data);

  if (chartInstance) chartInstance.destroy();
  chartInstance = new Chart(expenseChart, {
    type: 'pie',
    data: {
      labels: categories,
      datasets: [{ data: values }]
    }
  });

  const avg = (total / ((toDate - fromDate) / (1000*60*60*24) + 1)).toFixed(2);
  const biggestCat = categories[values.indexOf(Math.max(...values))] || "None";

  reportSummary.innerHTML = `
    <p>Total Spend: ${total}</p>
    <p>Average Daily Spend: ${avg}</p>
    <p>Biggest Category: ${biggestCat}</p>
  `;
});

// ==== Budget ====
const saveBudgetBtn = document.getElementById("saveBudget");
const budgetStatus = document.getElementById("budgetStatus");

saveBudgetBtn.addEventListener("click", async () => {
  if (!currentUser) return;
  const budget = document.getElementById("budgetAmount").value;
  if (!budget) return;

  await db.collection("users").doc(currentUser.uid).set({ budget: Number(budget) }, { merge: true });
  checkBudget();
});

async function checkBudget() {
  if (!currentUser) return;
  const userDoc = await db.collection("users").doc(currentUser.uid).get();
  const budget = userDoc.data()?.budget || 0;

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const snapshot = await db.collection("users").doc(currentUser.uid).collection("expenses")
    .where("date", ">=", monthStart).get();

  let total = 0;
  snapshot.forEach(doc => total += doc.data().amount);

  if (budget && total > budget) {
    budgetStatus.textContent = `⚠️ Over budget! (${total}/${budget})`;
    budgetStatus.style.color = "red";
  } else {
    budgetStatus.textContent = `✅ Within budget (${total}/${budget || 0})`;
    budgetStatus.style.color = "green";
  }
}

auth.onAuthStateChanged(() => checkBudget());

// ==== PWA Service Worker ====
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("service-worker.js");
}
