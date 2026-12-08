
const registerDialog = document.getElementById("register-dialog");
const openRegister = document.getElementById("open-register");
const closeRegister = document.getElementById("close-register");
const registerForm = document.getElementById("register-form");
const registerMessage = document.getElementById("register-message");

const registerRole = document.getElementById("register-role");

const riderFields = document.getElementById("rider-fields");
const driverFields = document.getElementById("driver-fields");

const addressInput = document.getElementById("register-address");
const zipInput = document.getElementById("register-zip");
const licenseInput = document.getElementById("register-license");

registerRole.addEventListener("change", () => {
  const isRider = registerRole.value === "rider";
  const isDriver = registerRole.value === "driver";

  riderFields.hidden = !isRider;
  driverFields.hidden = !isDriver;

  addressInput.required = isRider;
  zipInput.required = isRider;
  licenseInput.required = isDriver;
});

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

  const userRole = registerRole.value;

  const fullName = document.getElementById("register-name").value.trim();
  const email = document.getElementById("register-email").value.trim();
  const userPassword = document.getElementById("register-password").value;
  const phone = document.getElementById("register-phone").value.trim();

  const registrationData = {
    userRole,
    fullName,
    email,
    userPassword,
    phone
  };

  if (userRole === "rider") {
    registrationData.streetAddress = addressInput.value.trim();
    registrationData.streetZip = zipInput.value.trim();
  } else if (userRole === "driver") {
    registrationData.licenseNumber = licenseInput.value.trim();
  } else {
    registerMessage.textContent = "Select an account type.";
    return;
  }

  try {
    const response = await fetch("/api/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(registrationData)
    });

    const data = await response.json();

    if (!response.ok) {
      registerMessage.textContent = data.message;
      return;
    }

    alert("Account created successfully! You can now sign in.");

    registerForm.reset();
    registerDialog.close();
    
    riderFields.hidden = true;
    driverFields.hidden = true;

    addressInput.required = false;
    zipInput.required = false;
    licenseInput.required = false;

    document.getElementById("user-role").value = userRole;
    document.getElementById("email").value = email;

  } catch (error) {
    console.error("Registration error:", error);
    registerMessage.textContent =
      "Unable to connect to the server.";
  }
});
