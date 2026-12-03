/**
 * Yalem Event Rentals
 * Main JavaScript File
 */

document.addEventListener('DOMContentLoaded', function() {
    initNavigation();
    initGallery();
    initFAQ();
    initBookingForm();
    initContactForm();
});

/**
 * Navigation functionality
 */
function initNavigation() {
    const menuToggle = document.querySelector('.menu-toggle');
    const navLinks = document.querySelector('.nav-links');
    const header = document.querySelector('header');

    if (menuToggle && navLinks) {
        menuToggle.addEventListener('click', function() {
            const isOpen = navLinks.classList.toggle('active');
            menuToggle.classList.toggle('active', isOpen);
            menuToggle.setAttribute('aria-expanded', String(isOpen));
        });
    }

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const targetId = this.getAttribute('href');
            if (!targetId || targetId === '#') return;
            const targetElement = document.querySelector(targetId);

            if (targetElement) {
                e.preventDefault();
                if (navLinks && navLinks.classList.contains('active')) {
                    navLinks.classList.remove('active');
                    if (menuToggle) {
                        menuToggle.classList.remove('active');
                        menuToggle.setAttribute('aria-expanded', 'false');
                    }
                }
                window.scrollTo({
                    top: targetElement.offsetTop - 76,
                    behavior: 'smooth'
                });
            }
        });
    });

    if (header) {
        window.addEventListener('scroll', function() {
            header.classList.toggle('scrolled', window.scrollY > 40);
        });
    }
}

/**
 * Helper to derive a clean unit suffix for display
 */
function getProductUnitLabel(product) {
    if (product.category === 'chairs') return '/ chair';
    if (product.category === 'tables') return '/ table';
    if (product.category === 'tents') return '/ 24hr';
    if (product.category === 'backdrops') return '/ set';
    return '';
}

/**
 * Render the product catalog dynamically from PRODUCTS
 */
function renderProductCatalog() {
    const galleryGrid = document.getElementById('product-gallery-grid');
    if (!galleryGrid) return;

    if (typeof PRODUCTS === 'undefined') {
        console.error('PRODUCTS is not defined. Ensure products.js is loaded.');
        return;
    }

    let html = '';
    Object.values(PRODUCTS).forEach(product => {
        const minQty = product.minimumQuantity || 1;
        const unitLabel = getProductUnitLabel(product);
        html += `
            <article class="gallery-item product-card" data-category="${product.category}">
                <div class="product-card-media">
                    <img src="${product.image}" alt="${product.name}" loading="lazy">
                    ${minQty > 1 ? `<span class="product-min-badge">Min. ${minQty}</span>` : ''}
                    <button type="button" class="product-zoom-btn" aria-label="View larger photo of ${product.name}">
                        <i class="fas fa-expand-alt"></i>
                    </button>
                </div>
                <div class="product-card-body">
                    <span class="product-card-category">${product.category}</span>
                    <h3>${product.name}</h3>
                    <p class="product-price">$${(product.unitAmount / 100).toFixed(2)} <span class="product-price-unit">${unitLabel}</span></p>
                    <div class="product-card-actions">
                        <div class="product-qty-control">
                            <button type="button" class="product-qty-btn product-qty-minus" data-id="${product.id}" aria-label="Decrease ${product.name} quantity">−</button>
                            <input type="number" class="product-qty-input" data-id="${product.id}" value="${minQty}" min="${minQty}" step="1" aria-label="${product.name} quantity">
                            <button type="button" class="product-qty-btn product-qty-plus" data-id="${product.id}" aria-label="Increase ${product.name} quantity">+</button>
                        </div>
                        <button type="button" class="btn btn-primary btn-add-to-cart" data-id="${product.id}">
                            <i class="fas fa-shopping-bag"></i> Add
                        </button>
                    </div>
                </div>
            </article>
        `;
    });

    galleryGrid.innerHTML = html;

    const qtyControls = galleryGrid.querySelectorAll('.product-qty-control');
    qtyControls.forEach(control => {
        const input = control.querySelector('.product-qty-input');
        const minusBtn = control.querySelector('.product-qty-minus');
        const plusBtn = control.querySelector('.product-qty-plus');

        minusBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            const productId = input.getAttribute('data-id');
            const minQty = PRODUCTS[productId] && PRODUCTS[productId].minimumQuantity ? PRODUCTS[productId].minimumQuantity : 1;
            const currentQty = parseInt(input.value, 10) || minQty;
            input.value = Math.max(minQty, currentQty - 1);
        });

        plusBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            const currentQty = parseInt(input.value, 10) || 1;
            input.value = currentQty + 1;
        });

        input.addEventListener('click', function(e) {
            e.stopPropagation();
        });

        input.addEventListener('blur', function() {
            const productId = input.getAttribute('data-id');
            const minQty = PRODUCTS[productId] && PRODUCTS[productId].minimumQuantity ? PRODUCTS[productId].minimumQuantity : 1;
            const currentQty = parseInt(input.value, 10);
            if (!currentQty || currentQty < minQty) input.value = minQty;
        });
    });

    const addBtns = galleryGrid.querySelectorAll('.btn-add-to-cart');
    addBtns.forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const productId = this.getAttribute('data-id');
            const qtyInput = galleryGrid.querySelector(`.product-qty-input[data-id="${productId}"]`);
            const minQty = PRODUCTS[productId] && PRODUCTS[productId].minimumQuantity ? PRODUCTS[productId].minimumQuantity : 1;
            const qty = qtyInput ? Math.max(minQty, parseInt(qtyInput.value, 10) || minQty) : minQty;
            if (qtyInput) qtyInput.value = qty;

            if (typeof Cart !== 'undefined') {
                Cart.add(productId, qty);
                if (typeof updateCartBadge === 'function') updateCartBadge();
                if (typeof showCartToast === 'function') showCartToast(qty + ' × ' + PRODUCTS[productId].name + ' added');

                const originalHtml = this.innerHTML;
                this.classList.add('added');
                this.innerHTML = '<i class="fas fa-check"></i> Added';
                setTimeout(() => {
                    this.classList.remove('added');
                    this.innerHTML = originalHtml;
                }, 1100);
            }
        });
    });
}

/**
 * Gallery filtering & lightbox functionality
 */
function initGallery() {
    renderProductCatalog();

    const galleryItems = document.querySelectorAll('#product-gallery-grid .gallery-item');
    const filterButtons = document.querySelectorAll('.filter-btn');

    filterButtons.forEach(button => {
        button.addEventListener('click', () => {
            filterButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');

            const filterValue = button.getAttribute('data-filter');

            galleryItems.forEach(item => {
                if (filterValue === 'all') {
                    item.style.display = 'flex';
                } else {
                    const itemCategory = item.getAttribute('data-category');
                    item.style.display = (itemCategory === filterValue) ? 'flex' : 'none';
                }
            });
        });
    });

    const galleryLightbox = document.getElementById('gallery-lightbox');
    const lightboxImage = document.getElementById('lightbox-image');
    const lightboxCaption = document.querySelector('.lightbox-caption');
    const closeLightbox = document.querySelector('.close-lightbox');
    const lightboxPrev = document.querySelector('.lightbox-prev');
    const lightboxNext = document.querySelector('.lightbox-next');

    if (!galleryLightbox) return;

    let currentImageIndex = 0;
    const visibleGalleryItems = () => Array.from(galleryItems).filter(item => item.style.display !== 'none');

    function openLightboxForItem(item) {
        const img = item.querySelector('img');
        const title = item.querySelector('h3').textContent;

        lightboxImage.src = img.src;
        lightboxImage.alt = title;
        lightboxCaption.innerHTML = `<h3>${title}</h3>`;
        galleryLightbox.classList.add('active');

        const visibleItems = visibleGalleryItems();
        currentImageIndex = visibleItems.indexOf(item);
        updateNavigation();
    }

    galleryItems.forEach(item => {
        const media = item.querySelector('.product-card-media');
        if (media) {
            media.addEventListener('click', function() {
                openLightboxForItem(item);
            });
        }
    });

    function closeLightboxModal() {
        galleryLightbox.classList.remove('active');
    }

    if (closeLightbox) {
        closeLightbox.addEventListener('click', closeLightboxModal);
    }

    galleryLightbox.addEventListener('click', function(e) {
        if (e.target === galleryLightbox) closeLightboxModal();
    });

    function showPrev() {
        const visibleItems = visibleGalleryItems();
        if (visibleItems.length === 0) return;
        currentImageIndex = (currentImageIndex - 1 + visibleItems.length) % visibleItems.length;
        updateLightboxContent(visibleItems[currentImageIndex]);
    }

    function showNext() {
        const visibleItems = visibleGalleryItems();
        if (visibleItems.length === 0) return;
        currentImageIndex = (currentImageIndex + 1) % visibleItems.length;
        updateLightboxContent(visibleItems[currentImageIndex]);
    }

    if (lightboxPrev) lightboxPrev.addEventListener('click', showPrev);
    if (lightboxNext) lightboxNext.addEventListener('click', showNext);

    document.addEventListener('keydown', function(e) {
        if (!galleryLightbox.classList.contains('active')) return;
        if (e.key === 'Escape') closeLightboxModal();
        if (e.key === 'ArrowLeft') showPrev();
        if (e.key === 'ArrowRight') showNext();
    });

    function updateLightboxContent(item) {
        const img = item.querySelector('img');
        const title = item.querySelector('h3').textContent;
        lightboxImage.src = img.src;
        lightboxImage.alt = title;
        lightboxCaption.innerHTML = `<h3>${title}</h3>`;
    }

    function updateNavigation() {
        const visibleItems = visibleGalleryItems();
        const display = visibleItems.length <= 1 ? 'none' : 'flex';
        if (lightboxPrev) lightboxPrev.style.display = display;
        if (lightboxNext) lightboxNext.style.display = display;
    }
}

/**
 * FAQ accordion functionality
 */
function initFAQ() {
    const faqItems = document.querySelectorAll('.faq-item');

    faqItems.forEach(item => {
        const question = item.querySelector('.faq-question');
        const answer = item.querySelector('.faq-answer');
        if (!question || !answer) return;

        question.addEventListener('click', function() {
            const isActive = item.classList.toggle('active');
            question.setAttribute('aria-expanded', String(isActive));
            answer.style.maxHeight = isActive ? answer.scrollHeight + 'px' : '0px';
        });
    });
}

/**
 * Booking form functionality
 */
function initBookingForm() {
    const bookingForm = document.getElementById('booking-form');
    if (!bookingForm) return;

    const nextButtons = bookingForm.querySelectorAll('.next-step');
    const prevButtons = bookingForm.querySelectorAll('.prev-step');
    const formSteps = bookingForm.querySelectorAll('.form-step');
    const stepIndicators = document.querySelectorAll('.booking-step-indicator');
    const summaryContent = document.getElementById('summary-content');

    const eventDateInput = document.getElementById('event-date');
    const serviceTypeSelect = document.getElementById('service-type');
    const itemQuantityInput = document.getElementById('item-quantity');
    const rentalDurationSelect = document.getElementById('rental-duration');
    const deliveryOptionSelect = document.getElementById('delivery-option');
    const setupTimeInput = document.getElementById('setup-time');
    const breakdownTimeInput = document.getElementById('breakdown-time');

    const servicePricing = {
        'chairs': 2,
        'chairs-covered': 2.5,
        'tables-rect': 10,
        'tables-round': 10,
        'tents-10x20': 100,
        'tents-10x30': 150,
        'tents-20x40': 350,
        'backdrops': 30,
        'decorations': 200
    };

    function setActiveStep(stepNumber) {
        formSteps.forEach(step => {
            const num = parseInt(step.getAttribute('data-step'), 10);
            step.classList.toggle('active', num === stepNumber);
        });

        stepIndicators.forEach(ind => {
            const num = parseInt(ind.getAttribute('data-step-indicator'), 10);
            ind.classList.toggle('active', num === stepNumber);
            ind.classList.toggle('completed', num < stepNumber);
        });
    }

    if (eventDateInput) {
        eventDateInput.addEventListener('input', function(e) {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length >= 4) {
                value = value.slice(0, 2) + '/' + value.slice(2);
            }
            if (value.length >= 7) {
                value = value.slice(0, 5) + '/' + value.slice(5, 9);
            }
            e.target.value = value;

            if (value.length === 10) {
                const date = new Date(value);
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                if (isNaN(date.getTime()) || date < today) {
                    showError(eventDateInput, 'Please select a valid future date');
                } else if (window.YalemBookedDates && window.YalemBookedDates.isBooked(value)) {
                    showError(eventDateInput, 'This date is already booked. Please select an available date.');
                } else {
                    clearError(eventDateInput);
                }
            }
            updateBookingSummary();
        });
    }

    function showError(input, message) {
        const formGroup = input.closest('.form-group');
        if (!formGroup) return;
        let errorDiv = formGroup.querySelector('.error-message');
        if (!errorDiv) {
            errorDiv = document.createElement('div');
            errorDiv.className = 'error-message';
            formGroup.appendChild(errorDiv);
        }
        errorDiv.textContent = message;
        input.classList.add('error');
    }

    function clearError(input) {
        const formGroup = input.closest('.form-group');
        if (!formGroup) return;
        const errorDiv = formGroup.querySelector('.error-message');
        if (errorDiv) errorDiv.remove();
        input.classList.remove('error');
    }

    nextButtons.forEach(button => {
        button.addEventListener('click', function() {
            const currentStep = parseInt(this.closest('.form-step').getAttribute('data-step'), 10);
            if (validateStep(currentStep)) {
                setActiveStep(currentStep + 1);
                updateBookingSummary();
            }
        });
    });

    prevButtons.forEach(button => {
        button.addEventListener('click', function() {
            const currentStep = parseInt(this.closest('.form-step').getAttribute('data-step'), 10);
            setActiveStep(currentStep - 1);
        });
    });

    function formatTime12Hour(time24) {
        if (!time24) return '';
        const [hours, minutes] = time24.split(':');
        let hour = parseInt(hours, 10);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        hour = hour % 12 || 12;
        return `${hour}:${minutes} ${ampm}`;
    }

    bookingForm.addEventListener('submit', function(e) {
        e.preventDefault();
        if (!validateStep(1) || !validateStep(2) || !validateStep(3)) {
            if (!validateStep(1)) setActiveStep(1);
            else if (!validateStep(2)) setActiveStep(2);
            return;
        }

        const formData = new FormData(bookingForm);
        const setupTime = setupTimeInput ? setupTimeInput.value : '';
        const breakdownTime = breakdownTimeInput ? breakdownTimeInput.value : '';

        const payload = {};
        formData.forEach((value, key) => {
            if (key === '_gotcha' && !value) return;
            payload[key] = value;
        });

        payload['setup-time'] = formatTime12Hour(setupTime) + ' (Original: ' + setupTime + ')';
        payload['breakdown-time'] = formatTime12Hour(breakdownTime) + ' (Original: ' + breakdownTime + ')';
        payload['_replyto'] = payload.email || '';
        payload['_subject'] = `New Booking Request — ${payload['event-date'] || 'Website'} (${payload.name || 'Customer'})`;
        if (summaryContent) {
            payload['booking-summary'] = summaryContent.innerText;
        }

        const submitButton = bookingForm.querySelector('button[type="submit"]');
        const originalText = submitButton.textContent;
        submitButton.textContent = 'Submitting...';
        submitButton.disabled = true;

        fetch(bookingForm.getAttribute('action'), {
            method: 'POST',
            body: JSON.stringify(payload),
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        })
        .then(async response => {
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                const msg = (data.errors && data.errors.map(err => err.message).join(', ')) || data.error || 'Form submission failed';
                throw new Error(msg);
            }
            if (eventDateInput && eventDateInput.value && window.YalemBookedDates) {
                window.YalemBookedDates.addLocal(eventDateInput.value);
            }
            const successMessage = document.getElementById('booking-success-message');
            const step3Buttons = bookingForm.querySelector('.form-step[data-step="3"] .form-buttons');

            if (successMessage) {
                if (step3Buttons) step3Buttons.style.display = 'none';
                successMessage.style.display = 'block';

                if (!document.getElementById('new-booking-btn')) {
                    const newBookingBtn = document.createElement('button');
                    newBookingBtn.type = 'button';
                    newBookingBtn.id = 'new-booking-btn';
                    newBookingBtn.className = 'btn btn-primary';
                    newBookingBtn.textContent = 'Make Another Booking';
                    newBookingBtn.style.marginTop = '1rem';
                    successMessage.appendChild(newBookingBtn);

                    newBookingBtn.addEventListener('click', function() {
                        bookingForm.reset();
                        setActiveStep(1);
                        updateBookingSummary();
                        successMessage.style.display = 'none';
                        if (step3Buttons) step3Buttons.style.display = 'flex';
                        newBookingBtn.remove();
                    });
                }

                successMessage.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        })
        .catch(error => {
            console.error('Booking submission error:', error);
            alert('Could not send your booking request: ' + error.message + '\n\nPlease call us at 301-503-0261 or email Yalemeventrentals@gmail.com.');
        })
        .finally(() => {
            submitButton.textContent = originalText;
            submitButton.disabled = false;
        });
    });

    function validateStep(step) {
        let isValid = true;
        const currentStepElement = bookingForm.querySelector(`.form-step[data-step="${step}"]`);
        if (!currentStepElement) return true;
        const requiredFields = currentStepElement.querySelectorAll('[required]');

        requiredFields.forEach(field => {
            if (!field.value.trim()) {
                isValid = false;
                showError(field, 'This field is required');
            } else {
                clearError(field);
            }
        });

        if (step === 1 && eventDateInput && eventDateInput.value.trim()) {
            const val = eventDateInput.value.trim();
            const parsedDate = new Date(val);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            if (!/^\d{2}\/\d{2}\/\d{4}$/.test(val) || isNaN(parsedDate.getTime())) {
                isValid = false;
                showError(eventDateInput, 'Please enter a valid date (MM/DD/YYYY)');
            } else if (parsedDate < today) {
                isValid = false;
                showError(eventDateInput, 'Please select today or a future date');
            } else if (window.YalemBookedDates && window.YalemBookedDates.isBooked(val)) {
                isValid = false;
                showError(eventDateInput, 'This date is already booked. Please choose another date.');
            }
        }

        return isValid;
    }

    function updateBookingSummary() {
        if (!summaryContent) return;

        const date = eventDateInput ? eventDateInput.value.trim() : '';
        const serviceVal = serviceTypeSelect ? serviceTypeSelect.value : '';
        const serviceText = serviceTypeSelect && serviceTypeSelect.selectedIndex > 0
            ? serviceTypeSelect.options[serviceTypeSelect.selectedIndex].text.replace(/\s*\(.*?\)/, '')
            : '';
        const qty = itemQuantityInput ? parseInt(itemQuantityInput.value, 10) : 0;
        const durationText = rentalDurationSelect && rentalDurationSelect.selectedIndex > 0
            ? rentalDurationSelect.options[rentalDurationSelect.selectedIndex].text
            : '';
        const deliveryText = deliveryOptionSelect && deliveryOptionSelect.selectedIndex > 0
            ? deliveryOptionSelect.options[deliveryOptionSelect.selectedIndex].text
            : '';

        if (!date && !serviceVal && !qty && !durationText && !deliveryText) {
            summaryContent.innerHTML = '<p class="booking-summary-empty">Select your event date, rental item, and quantity to preview your estimated total here.</p>';
            return;
        }

        let summaryHTML = '<div class="booking-summary-content">';
        if (date) {
            summaryHTML += `<div class="summary-line"><span>Event Date</span><strong>${date}</strong></div>`;
        }
        if (serviceText) {
            summaryHTML += `<div class="summary-line"><span>Service</span><strong>${serviceText}</strong></div>`;
        }
        if (qty > 0) {
            summaryHTML += `<div class="summary-line"><span>Quantity</span><strong>${qty}</strong></div>`;
        }
        if (durationText) {
            summaryHTML += `<div class="summary-line"><span>Duration</span><strong>${durationText}</strong></div>`;
        }
        if (deliveryText) {
            summaryHTML += `<div class="summary-line"><span>Delivery</span><strong>${deliveryText}</strong></div>`;
        }
        if (serviceVal && qty > 0 && servicePricing[serviceVal]) {
            const unitPrice = servicePricing[serviceVal];
            const totalPrice = unitPrice * qty;
            summaryHTML += `<div class="summary-line total"><span>Estimated Total</span><strong>$${totalPrice.toFixed(2)}</strong></div>`;
        }
        summaryHTML += '</div>';
        summaryContent.innerHTML = summaryHTML;
    }

    const fieldsToWatch = [
        eventDateInput,
        serviceTypeSelect,
        itemQuantityInput,
        rentalDurationSelect,
        deliveryOptionSelect
    ].filter(Boolean);

    fieldsToWatch.forEach(field => {
        field.addEventListener('change', updateBookingSummary);
        field.addEventListener('input', updateBookingSummary);
    });
}

/**
 * Contact form functionality
 */
function initContactForm() {
    const contactForm = document.getElementById('contact-form');
    if (!contactForm) return;

    const rentalItems = contactForm.querySelectorAll('input[name="rental-items"]');
    rentalItems.forEach(item => {
        item.addEventListener('change', function() {
            const quantityGroup = document.getElementById(`${this.id}-quantity-group`);
            if (quantityGroup) {
                quantityGroup.style.display = this.checked ? 'block' : 'none';
            }
        });
    });

    contactForm.addEventListener('submit', function(e) {
        let isValid = true;

        contactForm.querySelectorAll('.error-message').forEach(msg => { msg.textContent = ''; });

        const requiredFields = contactForm.querySelectorAll('[required]');
        requiredFields.forEach(field => {
            if (!field.value.trim()) {
                const formGroup = field.closest('.form-group');
                const errorMessage = formGroup ? formGroup.querySelector('.error-message') : null;
                if (errorMessage) errorMessage.textContent = 'This field is required';
                field.classList.add('error');
                isValid = false;
            } else {
                field.classList.remove('error');
            }
        });

        const emailField = contactForm.querySelector('#email');
        if (emailField && emailField.value.trim()) {
            const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailPattern.test(emailField.value)) {
                const formGroup = emailField.closest('.form-group');
                const errorMessage = formGroup ? formGroup.querySelector('.error-message') : null;
                if (errorMessage) errorMessage.textContent = 'Please enter a valid email address';
                emailField.classList.add('error');
                isValid = false;
            }
        }

        if (!isValid) {
            e.preventDefault();
            return;
        }

        if (contactForm.getAttribute('action').includes('formspree.io')) {
            e.preventDefault();
            const formData = new FormData(contactForm);
            const payload = {};
            const selectedItems = [];
            formData.forEach((value, key) => {
                if (key === '_gotcha' && !value) return;
                if (key === 'rental-items') {
                    selectedItems.push(value);
                } else {
                    payload[key] = value;
                }
            });
            if (selectedItems.length > 0) {
                payload['rental-items'] = selectedItems.join(', ');
            }
            payload['_replyto'] = payload.email || '';

            const submitButton = contactForm.querySelector('button[type="submit"]');
            const originalText = submitButton ? submitButton.textContent : '';
            if (submitButton) {
                submitButton.textContent = 'Sending...';
                submitButton.disabled = true;
            }

            fetch(contactForm.getAttribute('action'), {
                method: 'POST',
                body: JSON.stringify(payload),
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            })
            .then(async response => {
                const data = await response.json().catch(() => ({}));
                if (!response.ok) {
                    const msg = (data.errors && data.errors.map(err => err.message).join(', ')) || data.error || 'Form submission failed';
                    throw new Error(msg);
                }
                if (submitButton) submitButton.style.display = 'none';

                const successMessage = document.getElementById('form-success-message');
                if (successMessage) {
                    successMessage.style.display = 'block';
                    if (!document.getElementById('new-request-btn')) {
                        const newRequestBtn = document.createElement('button');
                        newRequestBtn.type = 'button';
                        newRequestBtn.id = 'new-request-btn';
                        newRequestBtn.className = 'btn btn-primary';
                        newRequestBtn.textContent = 'Make Another Request';
                        newRequestBtn.style.marginTop = '1rem';
                        successMessage.appendChild(newRequestBtn);

                        newRequestBtn.addEventListener('click', function() {
                            contactForm.reset();
                            contactForm.querySelectorAll('.quantity-group').forEach(group => {
                                group.style.display = 'none';
                            });
                            successMessage.style.display = 'none';
                            if (submitButton) submitButton.style.display = 'inline-flex';
                            newRequestBtn.remove();
                        });
                    }
                    successMessage.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            })
            .catch(error => {
                console.error('Contact form error:', error);
                alert('Could not send your request: ' + error.message + '\n\nPlease call us at 301-503-0261 or email Yalemeventrentals@gmail.com.');
            })
            .finally(() => {
                if (submitButton) {
                    submitButton.textContent = originalText;
                    submitButton.disabled = false;
                }
            });
        }
    });
}
