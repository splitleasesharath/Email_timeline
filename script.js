class EmailTimeline {
    constructor() {
        this.timeline = document.getElementById('timeline');
        this.emailSteps = [];
        this.draggedItem = null;
        this.modal = null;
        this.currentComparisonStep = null;
        this.init();
    }

    init() {
        this.loadFromLocalStorage();
        this.setupEventListeners();
        this.loadFromDataFile();
    }

    setupEventListeners() {
        document.getElementById('add-step').addEventListener('click', () => this.addNewStep());
        document.getElementById('save-timeline').addEventListener('click', () => this.saveToLocalStorage());
        document.getElementById('export-timeline').addEventListener('click', () => this.exportTimeline());
        document.getElementById('import-timeline').addEventListener('click', () => {
            document.getElementById('import-file').click();
        });
        document.getElementById('import-file').addEventListener('change', (e) => this.importTimeline(e));
        
        this.setupDragAndDrop();
        this.setupModalEventListeners();
    }

    addInitialSteps() {
        this.addStep('Welcome Email', true);
        this.addStep('Invite to Send a Proposal', true);
        this.renderTimeline();
    }

    addStep(title, skipRender = false) {
        const stepId = 'step-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
        const step = {
            id: stepId,
            title: title,
            oldImage: null,
            newImage: null
        };
        this.emailSteps.push(step);
        
        if (!skipRender) {
            this.renderTimeline();
            this.saveToLocalStorage();
            this.showNotification('New email step added!');
        }
    }

    renderTimeline() {
        this.timeline.innerHTML = '';
        
        this.emailSteps.forEach((step, index) => {
            const stepElement = this.createStepElement(step);
            this.timeline.appendChild(stepElement);
            
            if (index < this.emailSteps.length - 1) {
                const arrow = document.createElement('span');
                arrow.className = 'arrow';
                arrow.innerHTML = '→';
                this.timeline.appendChild(arrow);
            }
        });
    }

    createStepElement(step) {
        const li = document.createElement('li');
        li.className = 'email-step';
        li.draggable = true;
        li.dataset.stepId = step.id;
        
        li.innerHTML = `
            <div class="email-header">
                <input type="text" class="title-input" value="${step.title}" placeholder="Email title">
                <button class="delete-step" title="Delete this step">×</button>
            </div>
            <div class="side-by-side">
                <div class="old">
                    <label>Old Version</label>
                    <div class="image-container">
                        ${step.oldImage ? 
                            `<img src="${step.oldImage}" alt="Old version">` : 
                            '<div class="image-placeholder">No image uploaded</div>'}
                    </div>
                    <button class="upload-btn" data-type="old">Upload Image</button>
                    <input type="file" accept="image/*" style="display: none;" data-type="old">
                </div>
                <div class="new">
                    <label>New Version</label>
                    <div class="image-container">
                        ${step.newImage ? 
                            `<img src="${step.newImage}" alt="New version">` : 
                            '<div class="image-placeholder">No image uploaded</div>'}
                    </div>
                    <button class="upload-btn" data-type="new">Upload Image</button>
                    <input type="file" accept="image/*" style="display: none;" data-type="new">
                </div>
            </div>
            <button class="compare-btn">Compare Versions</button>
        `;
        
        this.attachStepEventListeners(li, step);
        
        return li;
    }

    attachStepEventListeners(element, step) {
        const titleInput = element.querySelector('.title-input');
        titleInput.addEventListener('input', (e) => {
            step.title = e.target.value;
            this.saveToLocalStorage();
        });
        
        const deleteBtn = element.querySelector('.delete-step');
        deleteBtn.addEventListener('click', () => {
            if (confirm('Are you sure you want to delete this email step?')) {
                this.deleteStep(step.id);
            }
        });
        
        const compareBtn = element.querySelector('.compare-btn');
        compareBtn.addEventListener('click', () => {
            this.openComparisonModal(step);
        });
        
        const uploadButtons = element.querySelectorAll('.upload-btn');
        const fileInputs = element.querySelectorAll('input[type="file"]');
        
        uploadButtons.forEach((btn, index) => {
            btn.addEventListener('click', () => {
                fileInputs[index].click();
            });
        });
        
        fileInputs.forEach((input) => {
            input.addEventListener('change', (e) => {
                this.handleImageUpload(e, step, input.dataset.type);
            });
        });
    }

    handleImageUpload(event, step, imageType) {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                if (imageType === 'old') {
                    step.oldImage = e.target.result;
                } else {
                    step.newImage = e.target.result;
                }
                this.renderTimeline();
                this.saveToLocalStorage();
                this.showNotification('Image uploaded successfully!');
            };
            reader.readAsDataURL(file);
        }
    }

    deleteStep(stepId) {
        this.emailSteps = this.emailSteps.filter(step => step.id !== stepId);
        this.renderTimeline();
        this.saveToLocalStorage();
        this.showNotification('Email step deleted!');
    }

    addNewStep() {
        const title = prompt('Enter the title for the new email step:');
        if (title) {
            this.addStep(title);
        }
    }

    setupDragAndDrop() {
        this.timeline.addEventListener('dragstart', (e) => {
            if (e.target.classList.contains('email-step')) {
                this.draggedItem = e.target;
                e.target.classList.add('dragging');
            }
        });

        this.timeline.addEventListener('dragend', (e) => {
            if (e.target.classList.contains('email-step')) {
                e.target.classList.remove('dragging');
                this.draggedItem = null;
                this.reorderSteps();
            }
        });

        this.timeline.addEventListener('dragover', (e) => {
            e.preventDefault();
            const afterElement = this.getDragAfterElement(e.clientX);
            if (afterElement == null) {
                this.timeline.appendChild(this.draggedItem);
            } else {
                this.timeline.insertBefore(this.draggedItem, afterElement);
            }
        });
    }

    getDragAfterElement(x) {
        const draggableElements = [...this.timeline.querySelectorAll('.email-step:not(.dragging)')];
        
        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = x - box.left - box.width / 2;
            
            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    reorderSteps() {
        const newOrder = [];
        const stepElements = this.timeline.querySelectorAll('.email-step');
        
        stepElements.forEach(element => {
            const stepId = element.dataset.stepId;
            const step = this.emailSteps.find(s => s.id === stepId);
            if (step) {
                newOrder.push(step);
            }
        });
        
        this.emailSteps = newOrder;
        this.renderTimeline();
        this.saveToLocalStorage();
    }

    saveToLocalStorage() {
        localStorage.setItem('emailTimeline', JSON.stringify(this.emailSteps));
        this.showNotification('Timeline saved!');
    }

    loadFromLocalStorage() {
        const saved = localStorage.getItem('emailTimeline');
        if (saved) {
            try {
                this.emailSteps = JSON.parse(saved);
                this.renderTimeline();
            } catch (e) {
                console.error('Error loading saved timeline:', e);
                this.emailSteps = [];
            }
        }
    }

    exportTimeline() {
        const dataStr = JSON.stringify(this.emailSteps, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
        
        const exportLink = document.createElement('a');
        exportLink.setAttribute('href', dataUri);
        exportLink.setAttribute('download', 'email-timeline-' + new Date().toISOString().slice(0, 10) + '.json');
        document.body.appendChild(exportLink);
        exportLink.click();
        document.body.removeChild(exportLink);
        
        this.showNotification('Timeline exported!');
    }

    importTimeline(event) {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const importedData = JSON.parse(e.target.result);
                    if (Array.isArray(importedData)) {
                        this.emailSteps = importedData;
                        this.renderTimeline();
                        this.saveToLocalStorage();
                        this.showNotification('Timeline imported successfully!');
                    } else {
                        alert('Invalid timeline file format');
                    }
                } catch (error) {
                    alert('Error importing timeline: ' + error.message);
                }
            };
            reader.readAsText(file);
        }
        event.target.value = '';
    }

    showNotification(message) {
        const existing = document.querySelector('.notification');
        if (existing) {
            existing.remove();
        }
        
        const notification = document.createElement('div');
        notification.className = 'notification';
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    async loadFromDataFile() {
        try {
            const response = await fetch('./data.json');
            if (response.ok) {
                const data = await response.json();
                if (Array.isArray(data) && data.length > 0) {
                    this.emailSteps = data;
                    this.renderTimeline();
                    this.saveToLocalStorage();
                }
            }
        } catch (error) {
            console.log('No data.json file found or error loading it, using local storage or default data');
            if (this.emailSteps.length === 0) {
                this.addInitialSteps();
            }
        }
    }

    setupModalEventListeners() {
        this.modal = document.getElementById('comparison-modal');
        const closeBtn = this.modal.querySelector('.modal-close');
        const viewToggleBtns = this.modal.querySelectorAll('.view-toggle-btn');
        
        closeBtn.addEventListener('click', () => this.closeComparisonModal());
        
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) {
                this.closeComparisonModal();
            }
        });
        
        viewToggleBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                this.switchComparisonView(btn.dataset.view);
            });
        });
        
        this.setupSliderInteraction();
        
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modal.classList.contains('show')) {
                this.closeComparisonModal();
            }
        });
    }

    openComparisonModal(step) {
        this.currentComparisonStep = step;
        const modalTitle = document.getElementById('modal-title');
        const oldImage = document.getElementById('modal-old-image');
        const newImage = document.getElementById('modal-new-image');
        const sliderOld = document.querySelector('.slider-old');
        const sliderNew = document.querySelector('.slider-new');
        
        modalTitle.textContent = step.title || 'Email Comparison';
        
        if (step.oldImage) {
            oldImage.src = step.oldImage;
            oldImage.classList.add('has-source');
            sliderOld.src = step.oldImage;
        } else {
            oldImage.src = '';
            oldImage.classList.remove('has-source');
            sliderOld.src = '';
        }
        
        if (step.newImage) {
            newImage.src = step.newImage;
            newImage.classList.add('has-source');
            sliderNew.src = step.newImage;
        } else {
            newImage.src = '';
            newImage.classList.remove('has-source');
            sliderNew.src = '';
        }
        
        this.modal.classList.add('show');
        this.resetSliderPosition();
    }

    closeComparisonModal() {
        this.modal.classList.remove('show');
        this.currentComparisonStep = null;
    }

    switchComparisonView(view) {
        const viewToggleBtns = this.modal.querySelectorAll('.view-toggle-btn');
        const sideBySideView = document.getElementById('side-by-side-view');
        const sliderView = document.getElementById('slider-view');
        
        viewToggleBtns.forEach(btn => {
            if (btn.dataset.view === view) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        if (view === 'slider') {
            sideBySideView.style.display = 'none';
            sliderView.style.display = 'block';
            this.resetSliderPosition();
        } else {
            sideBySideView.style.display = 'flex';
            sliderView.style.display = 'none';
        }
    }

    setupSliderInteraction() {
        const sliderHandle = document.querySelector('.slider-handle');
        const sliderOverlay = document.querySelector('.slider-image-overlay');
        const sliderContainer = document.querySelector('.slider-container');
        let isDragging = false;
        
        const updateSliderPosition = (e) => {
            if (!isDragging) return;
            
            const containerRect = sliderContainer.getBoundingClientRect();
            const x = e.clientX || (e.touches && e.touches[0].clientX);
            const relativeX = x - containerRect.left;
            const percentage = Math.max(0, Math.min(100, (relativeX / containerRect.width) * 100));
            
            sliderHandle.style.left = percentage + '%';
            sliderOverlay.style.width = percentage + '%';
        };
        
        const startDragging = (e) => {
            isDragging = true;
            e.preventDefault();
            updateSliderPosition(e);
        };
        
        const stopDragging = () => {
            isDragging = false;
        };
        
        sliderHandle.addEventListener('mousedown', startDragging);
        sliderHandle.addEventListener('touchstart', startDragging);
        
        document.addEventListener('mousemove', updateSliderPosition);
        document.addEventListener('touchmove', updateSliderPosition);
        
        document.addEventListener('mouseup', stopDragging);
        document.addEventListener('touchend', stopDragging);
    }

    resetSliderPosition() {
        const sliderHandle = document.querySelector('.slider-handle');
        const sliderOverlay = document.querySelector('.slider-image-overlay');
        
        sliderHandle.style.left = '50%';
        sliderOverlay.style.width = '50%';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new EmailTimeline();
});