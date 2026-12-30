document.addEventListener("DOMContentLoaded", () => {

  // 로그인 로직 (기존과 동일)
  const DUMMY_ACCOUNTS = [
    { email: "test@mmca.com", password: "1234", name: "Jane Doe" },
    { email: "admin@mmca.com", password: "admin123", name: "Admin User" }
  ];

  function handleLogin() {
    const email = document.querySelector("input[type='text']").value;
    const password = document.querySelector("input[type='password']").value;

    const matched = DUMMY_ACCOUNTS.find(
      (acc) => acc.email === email && acc.password === password
    );

    if (matched) {
      const userName = matched.name;
      sessionStorage.setItem("userEmail", matched.email);
      sessionStorage.setItem("userName", userName);

      // 토스트 표시
      showToast("Welcome, " + userName + "!");

      // 1.5초 후 이동
      setTimeout(() => {
        location.href = "main.html";
      }, 2000);

    } else {
      const errorMsg = document.querySelector(".error_msg");
      errorMsg.textContent = "Invalid email or password. Please try again.";
      errorMsg.style.display = "block";
    }
  }

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "login_toast";
    toast.innerHTML = `
    <span class="toast_icon">✓</span>
    <span class="toast_msg">${message}</span>
  `;
    document.body.appendChild(toast);

    setTimeout(() => toast.classList.add("show"), 50);
    setTimeout(() => toast.classList.remove("show"), 1200);
  }
  // 더미 계정 자동입력 버튼 생성
  const dummyBtn = document.createElement("button");
  dummyBtn.type = "button";
  dummyBtn.className = "dummy_fill_btn";
  dummyBtn.textContent = "Use Test Account";

  let isFilled = false; // ← 토글 상태 추적

  dummyBtn.addEventListener("click", () => {
    const emailInput = document.querySelector("input[type='text']");
    const passwordInput = document.querySelector("input[type='password']");

    if (!isFilled) {
      emailInput.value = "test@mmca.com";
      passwordInput.value = "1234";
      dummyBtn.textContent = "Clear Test Account"; // ← 텍스트도 바뀌면 더 직관적
      isFilled = true;
    } else {
      emailInput.value = "";
      passwordInput.value = "";
      dummyBtn.textContent = "Use Test Account";
      isFilled = false;
    }
  });
  // .login_btn 바로 앞에 삽입
  const loginBtn = document.querySelector(".login_btn");
  loginBtn.parentNode.insertBefore(dummyBtn, loginBtn);

  document.querySelector(".login_btn").addEventListener("click", handleLogin);

  document.querySelectorAll("input[type='text'], input[type='password']").forEach((input) => {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleLogin();
    });
  });

  document.querySelectorAll(".sns_btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      alert("This feature is currently under preparation.");
    });
  });
});