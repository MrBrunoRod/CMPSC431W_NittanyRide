const registerDialog = document.getElementById("register-dialog");
const openRegister = document.getElementById("open-register");
const closeRegister = document.getElementById("close-register");
const registerForm = document.getElementById("register-form");
const registerMessage = document.getElementById("register-message");

openRegister.addEventListener("click", () => {
  registerMessage.textContent = "";
  registerDialog.showModal();
});

closeRegister.addEventListener("click", () => {
  registerDialog.close();
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  registerMessage.textContent = "";

  const fullName = document.getElementById("register-name").value.trim();
  const email = document.getElementById("register-email").value.trim();
  const userPassword = document.getElementById("register-password").value;
  const phone = document.getElementById("register-phone").value.trim();
  const streetAddress = document.getElementById("register-address").value.trim();
  const streetZip = document.getElementById("register-zip").value.trim();

  try {
    const response = await fetch("/api/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        fullName,
        email,
        userPassword,
        phone,
        streetAddress,
        streetZip
      })
    });

    const data = await response.json();

    if (!response.ok) {
      registerMessage.textContent = data.message;
      return;
    }

    alert("Account created successfully! You can now sign in.");

    registerForm.reset();
    registerDialog.close();

    // Prepare the login form for the newly registered rider.
    document.getElementById("user-role").value = "rider";
    document.getElementById("email").value = email;

  } catch (error) {
    console.error("Registration error:", error);
    registerMessage.textContent =
      "Unable to connect to the server.";
  }
});
