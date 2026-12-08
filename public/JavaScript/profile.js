(function () {
    const email = sessionStorage.getItem("userEmail");
    const form = document.getElementById("profileForm");
    const message = document.getElementById("profileMessage");

    function showMessage(text, isError) {
        message.textContent = text;
        message.className = isError ? "error" : "success";
    }

    if (!email) {
        showMessage("Log in again to edit your profile.", true);
        form.querySelectorAll("input, button").forEach((element) => {
            element.disabled = true;
        });
        return;
    }

    async function loadProfile() {
        try {
            const response = await fetch("/api/profile?email=" + encodeURIComponent(email));
            const data = await response.json();

            if (!response.ok) {
                showMessage(data.message, true);
                return;
            }

            document.getElementById("profileEmail").value = data.user.email;
            document.getElementById("profileRole").value = data.user.userRole;
            document.getElementById("profileFullName").value = data.user.fullName;
            document.getElementById("profilePhone").value = data.user.phone;
        } catch (error) {
            showMessage("Unable to connect to server. Please try again.", true);
        }
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        try {
            const response = await fetch("/api/profile", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email, 
                    fullName: document.getElementById("profileFullName").value,
                    phone: document.getElementById("profilePhone").value,
                    currentPassword: document.getElementById("profileCurrentPassword").value,
                    newPassword: document.getElementById("profileNewPassword").value,
                }),
            });
            const data = await response.json();

            if (!response.ok) {
                showMessage(data.message, true);
                return;
            }

            document.getElementById("profileCurrentPassword").value = "";
            document.getElementById("profileNewPassword").value = "";
            showMessage(data.message, false);
        } catch (error) {
            console.error(error)
            showMessage("Unable to connect to server. Please try again.", true);
        }
    });

    loadProfile();
})();