document.addEventListener('DOMContentLoaded', () => {
    // --- PRELOADER ---
    const preloader = document.getElementById('preloader');
    window.addEventListener('load', () => {
        preloader.classList.add('hidden');
    });

    // --- THEME TOGGLE ---
    const themeToggle = document.getElementById('themeToggle');
    const themeIcon = document.getElementById('themeIcon');
    const currentTheme = localStorage.getItem('theme') || 'dark';

    if (currentTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        themeIcon.classList.replace('fa-moon', 'fa-sun');
    }

    themeToggle.addEventListener('click', () => {
        let theme = document.documentElement.getAttribute('data-theme');
        if (theme === 'dark') {
            document.documentElement.removeAttribute('data-theme');
            localStorage.setItem('theme', 'light');
            themeIcon.classList.replace('fa-sun', 'fa-moon');
        } else {
            document.documentElement.setAttribute('data-theme', 'dark');
            localStorage.setItem('theme', 'dark');
            themeIcon.classList.replace('fa-moon', 'fa-sun');
        }
    });

    // --- MOBILE MENU ---
    const menuToggle = document.getElementById('menuToggle');
    const navMenu = document.getElementById('navMenu');
    menuToggle.addEventListener('click', () => {
        navMenu.classList.toggle('active');
    });

    // Close mobile menu when a link is clicked
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
            if (navMenu.classList.contains('active')) {
                navMenu.classList.remove('active');
            }
        });
    });

    // --- ACTIVE NAV LINK ON SCROLL ---
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-link');

    function updateActiveLink() {
        let index = sections.length;

        while (--index && window.scrollY + 50 < sections[index].offsetTop) {}

        navLinks.forEach((link) => link.classList.remove('active'));
        const activeLink = document.querySelector(`.nav-link[data-section="${sections[index].id}"]`);
        if(activeLink) {
            activeLink.classList.add('active');
        }
    }
    updateActiveLink();
    window.addEventListener('scroll', updateActiveLink);


    // --- CHAT DEMO (GEMINI POWERED) ---
    const chatForm = document.getElementById('chatForm');
    const chatInput = document.getElementById('chatInput');
    const chatMessages = document.getElementById('chatMessages');
    const chatSendBtn = document.getElementById('chatSendBtn');
    const typingIndicator = document.getElementById('typingIndicator');
    const initialTime = document.getElementById('initialTime');
    initialTime.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // --- IMPORTANT ---
    // It is NOT recommended to expose your API key on the client-side like this.
    // This is for demonstration purposes only. In a real application,
    // this API call should be made from a secure backend server.
    const GEMINI_API_KEY = 'AIzaSyACARfgpU4yWSIGZ18lu2APG7Sgj63YJg4';
    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${GEMINI_API_KEY}`;
    
    function addMessage(sender, text) {
        // Sanitize text to prevent XSS. A more robust solution like DOMPurify is recommended for production.
        const sanitizedText = text.replace(/</g, "&lt;").replace(/>/g, "&gt;");

        const messageDiv = document.createElement('div');
        messageDiv.classList.add('message', sender);
        
        // Do not animate user messages for instant feedback
        if (sender === 'user') {
            messageDiv.style.animation = 'none';
        }

        const avatar = `<div class="message-avatar">${sender === 'bot' ? '🤖' : '👤'}</div>`;
        const content = `
            <div class="message-content">
                <div class="message-bubble">${sanitizedText}</div>
                <div class="message-time">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
            </div>
        `;
        
        messageDiv.innerHTML = avatar + content;
        chatMessages.insertBefore(messageDiv, typingIndicator); // Insert before typing indicator
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    async function getGeminiResponse(prompt) {
        const maxRetries = 5; // Increased retries for more resilience
        let attempt = 0;

        while (attempt < maxRetries) {
            try {
                const payload = {
                    contents: [{ parts: [{ text: prompt }] }],
                };

                const response = await fetch(API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) {
                    const errorBody = await response.json().catch(() => ({ error: { message: response.statusText } }));
                    console.error(`API Error on attempt ${attempt + 1}:`, errorBody);
                    
                    // For server-side errors (5xx), we throw to trigger a retry
                    if (response.status >= 500) { 
                        throw new Error(`Server error (${response.status}): ${errorBody.error.message}`);
                    } 
                    
                    // For client-side errors (4xx), we return the error message directly
                    return `There was an issue with the request: ${errorBody.error.message}`;
                }

                const data = await response.json();
                const candidate = data.candidates?.[0];
                
                // Check for blocked content due to safety settings
                if (candidate && candidate.finishReason === 'SAFETY') {
                    return "I am unable to respond to this request due to safety restrictions.";
                }

                const text = candidate?.content?.parts?.[0]?.text;
                
                if (text) {
                    return text.trim(); // Success
                } else {
                    console.error('Unexpected API response format:', data);
                    return "Sorry, I received an empty response. Please try again.";
                }

            } catch (error) {
                console.error(`Error on attempt ${attempt + 1}:`, error.message);
                attempt++;
                if (attempt < maxRetries) {
                    // Exponential backoff with jitter
                    const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
                    console.log(`Retrying in ${(delay / 1000).toFixed(2)} seconds...`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                } else {
                    return `Sorry, the AI service is currently overloaded. Please try again in a few moments.`;
                }
            }
        }
    }


    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const userInput = chatInput.value.trim();
        if (!userInput) return;

        addMessage('user', userInput);
        chatInput.value = '';
        chatInput.disabled = true;
        chatSendBtn.disabled = true;

        typingIndicator.style.display = 'flex';
        chatMessages.scrollTop = chatMessages.scrollHeight;

        const botResponse = await getGeminiResponse(userInput);

        typingIndicator.style.display = 'none';

        addMessage('bot', botResponse);
        
        chatInput.disabled = false;
        chatSendBtn.disabled = false;
        chatInput.focus();
    });


    // --- FAQ ACCORDION ---
    const faqItems = document.querySelectorAll('.faq-item');
    faqItems.forEach(item => {
        const question = item.querySelector('.faq-question');
        question.addEventListener('click', () => {
            const isActive = item.classList.contains('active');
            const answer = item.querySelector('.faq-answer');

            // Close all items
            faqItems.forEach(i => {
                i.classList.remove('active');
                i.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
                i.querySelector('.faq-answer').style.maxHeight = null;
            });
            
            // Open the clicked one if it wasn't active
            if (!isActive) {
                item.classList.add('active');
                question.setAttribute('aria-expanded', 'true');
                answer.style.maxHeight = answer.scrollHeight + "px";
            }
        });
    });

    // --- CONTACT FORM VALIDATION ---
    const contactForm = document.getElementById('contactForm');
    contactForm.addEventListener('submit', (e) => {
        e.preventDefault();
        let isValid = true;

        // Simple validation for demonstration
        const name = document.getElementById('name');
        const email = document.getElementById('email');
        const message = document.getElementById('message');

        // Reset errors
        document.getElementById('nameError').textContent = '';
        document.getElementById('emailError').textContent = '';
        document.getElementById('messageError').textContent = '';

        if (name.value.trim() === '') {
            document.getElementById('nameError').textContent = 'Full name is required.';
            isValid = false;
        }
        if (!/^\S+@\S+\.\S+$/.test(email.value)) {
            document.getElementById('emailError').textContent = 'Please enter a valid email address.';
            isValid = false;
        }
        if (message.value.trim().length < 10) {
            document.getElementById('messageError').textContent = 'Message must be at least 10 characters long.';
            isValid = false;
        }
        
        // Honeypot check
        if (document.querySelector('[name="website"]').value) {
            isValid = false; // It's a bot
        }

        if (isValid) {
            const submitButton = contactForm.querySelector('button[type="submit"]');
            submitButton.innerHTML = 'Message Sent! <i class="fas fa-check-circle" style="margin-left: 0.5rem;"></i>';
            submitButton.style.background = 'var(--success-color)';
            
            setTimeout(() => {
                contactForm.reset();
                submitButton.innerHTML = 'Send Message <i class="fas fa-paper-plane" style="margin-left: 0.5rem;"></i>';
                submitButton.style.background = 'var(--primary-color)';
            }, 3000);
        }
    });


    // --- SCROLL TO TOP ---
    const scrollTopBtn = document.getElementById('scrollTop');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 300) {
            scrollTopBtn.classList.add('visible');
        } else {
            scrollTopBtn.classList.remove('visible');
        }
    });
    scrollTopBtn.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });

});
