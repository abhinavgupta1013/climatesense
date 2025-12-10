document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const togglePwdBtn = document.getElementById('togglePwd');
    const emailError = document.getElementById('emailError');
    const passwordError = document.getElementById('passwordError');

    // Toggle password visibility
    togglePwdBtn.addEventListener('click', function() {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        this.textContent = type === 'password' ? '👁️' : '👁️‍🗨️';
    });

    // Form validation
    loginForm.addEventListener('submit', function(e) {
        e.preventDefault();
        let isValid = true;

        // Reset errors
        emailError.textContent = '';
        passwordError.textContent = '';

        // Email validation
        if (!emailInput.value) {
            emailError.textContent = 'Email is required';
            isValid = false;
        } else if (!isValidEmail(emailInput.value)) {
            emailError.textContent = 'Please enter a valid email address';
            isValid = false;
        }

        // Password validation
        if (!passwordInput.value) {
            passwordError.textContent = 'Password is required';
            isValid = false;
        } else if (passwordInput.value.length < 6) {
            passwordError.textContent = 'Password must be at least 6 characters long';
            isValid = false;
        }

        // If form is valid, proceed with login
        if (isValid) {
            // Here you would typically make an API call to your backend
            console.log('Attempting login with:', {
                email: emailInput.value,
                password: passwordInput.value,
                remember: document.getElementById('remember').checked
            });

            // For demo purposes, simulate successful login
            localStorage.setItem('isLoggedIn', 'true');
            window.location.href = 'index.html'; // Redirect to home page
        }
    });

    // Email validation helper function
    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    // Forgot password handler
    document.getElementById('forgot').addEventListener('click', function(e) {
        e.preventDefault();
        // Add your forgot password logic here
        alert('Password reset functionality will be implemented soon!');
    });
});