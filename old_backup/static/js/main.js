document.addEventListener('DOMContentLoaded', () => {
    const header = document.getElementById('site-header');

    // Camera tuning: all scale, position, rotation and blur values live here.
    // The timeline uses these points from page progress 0 to 1.
    const CAMERA_PATH = {
        initial: { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 1, rotation: 0, filter: 'blur(0px)' },
        panRight: { x: '26vw', y: '-2vh', scale: 1.4, rotation: 0, filter: 'blur(0px)' },
        blurIn: { x: '18vw', y: '2vh', scale: 2.8, rotation: 0, filter: 'blur(5px)' },
        faceClose: { x: '12vw', y: '-2vh', scale: 3.5, rotation: 0, filter: 'blur(0px)' },
        tiltStart: { x: '-12vw', y: '1vh', scale: 3.2, rotation: 4, filter: 'blur(0px)' },
        tiltLeft: { x: '-22vw', y: '-1vh', scale: 2.2, rotation: 8, filter: 'blur(0px)' },
        returnNear: { x: 0, y: 0, scale: 1.2, rotation: 0, filter: 'blur(0px)' },
        returnStart: { x: 0, y: 0, scale: 1, rotation: 0, filter: 'blur(0px)' },
    };
    // Beginner note: the canvas draws a lightweight, full-screen background.
    // Each draw function handles one visual layer so the effects stay easy to tune.
    const setupSpaceBackground = () => {
        const canvas = document.getElementById('space-canvas');
        const context = canvas?.getContext('2d');
        if (!canvas || !context) return;

        const css = getComputedStyle(document.documentElement);
        const readNumber = (name, fallback) => {
            const value = parseFloat(css.getPropertyValue(name));
            return Number.isFinite(value) ? value : fallback;
        };
        const readColor = (name) => {
            const value = css.getPropertyValue(name).trim().replace('#', '');
            const hex = value.length === 3
                ? value.split('').map((part) => part + part).join('')
                : value;
            return [
                parseInt(hex.slice(0, 2), 16),
                parseInt(hex.slice(2, 4), 16),
                parseInt(hex.slice(4, 6), 16),
            ];
        };
        const rgba = (color, alpha) => `rgba(${color[0]},${color[1]},${color[2]},${alpha})`;
        const colors = {
            text: readColor('--text'),
            cyan: readColor('--neon-cyan'),
            coral: readColor('--neon-coral'),
            green: readColor('--neon-green'),
            red: readColor('--neon-red'),
        };
        const starOpacity = readNumber('--space-star-opacity', .55);
        const nebulaOpacity = readNumber('--space-nebula-opacity', .10);
        const elementOpacity = readNumber('--space-element-opacity', .10);
        const starSpeed = readNumber('--space-star-speed', 1);
        const nebulaSpeed = readNumber('--space-nebula-speed', 1);
        const elementSpeed = readNumber('--space-element-speed', 1);
        const playheadSpeed = readNumber('--space-playhead-speed', 1);
        const filmStripSpeed = readNumber('--space-film-strip-speed', 1);
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const compactScreen = window.matchMedia('(max-width: 700px)').matches;

        let width = 0;
        let height = 0;
        let stars = [];
        let planets = [];
        let orbits = [];
        let frameId = 0;
        let running = false;
        let mouseX = .5;
        let mouseY = .5;
        let scrollOffset = 0;
        let filmStrip = null;

        const createStars = () => {
            const count = compactScreen ? 55 : 130;
            stars = Array.from({ length: count }, (_, index) => ({
                x: Math.random(),
                y: Math.random(),
                size: .45 + Math.random() * 1.2,
                alpha: .18 + Math.random() * .52,
                phase: Math.random() * Math.PI * 2,
                depth: index % 3,
                speed: .35 + Math.random() * .8,
            }));
        };

        const createEditingElements = () => {
            const count = compactScreen ? 2 : 3;
            planets = Array.from({ length: count }, (_, index) => ({
                x: [.16, .82, .62][index],
                y: [.22, .35, .78][index],
                radius: 34 + index * 8,
                phase: index * 2,
                speed: .7 + index * .22,
            }));
            orbits = Array.from({ length: compactScreen ? 1 : 2 }, (_, index) => ({
                x: [.72, .28][index],
                y: [.52, .74][index],
                rx: 110 + index * 42,
                ry: 42 + index * 12,
                phase: index * 1.7,
            }));
        };

        const resizeCanvas = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            createStars();
            createEditingElements();
            if (reducedMotion) drawStaticStars();
        };

        const drawStars = (time) => {
            stars.forEach((star) => {
                const depth = star.depth + 1;
                const parallaxX = (mouseX - .5) * depth * 10;
                const parallaxY = (mouseY - .5) * depth * 7;
                const scrollY = scrollOffset * depth * .012;
                const x = ((star.x * width + parallaxX) % width + width) % width;
                const y = ((star.y * height + parallaxY - scrollY) % height + height) % height;
                const twinkle = reducedMotion
                    ? 1
                    : .72 + Math.sin(time * .001 * star.speed * starSpeed + star.phase) * .28;
                context.fillStyle = rgba(colors.text, star.alpha * starOpacity * twinkle);
                context.beginPath();
                context.arc(x, y, star.size, 0, Math.PI * 2);
                context.fill();
            });
        };

        // Reduced-motion mode only draws one static star layer.
        const drawStaticStars = () => {
            context.clearRect(0, 0, width, height);
            drawStars(0);
        };

        // Four soft radial gradients drift at very low opacity.
        const drawNebulae = (time) => {
            const nebulae = [
                { color: colors.cyan, x: .18, y: .24, radius: .34 },
                { color: colors.coral, x: .78, y: .28, radius: .30 },
                { color: colors.green, x: .24, y: .82, radius: .22 },
                { color: colors.red, x: .68, y: .76, radius: .26 },
            ];
            context.globalCompositeOperation = 'screen';
            nebulae.forEach((nebula, index) => {
                const driftX = Math.sin(time * .00006 * nebulaSpeed + index) * 22;
                const driftY = Math.cos(time * .00005 * nebulaSpeed + index) * 16;
                const x = nebula.x * width + driftX;
                const y = nebula.y * height + driftY;
                const radius = nebula.radius * Math.max(width, height);
                const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
                gradient.addColorStop(0, rgba(nebula.color, nebulaOpacity * .9));
                gradient.addColorStop(.45, rgba(nebula.color, nebulaOpacity * .45));
                gradient.addColorStop(1, rgba(nebula.color, 0));
                context.fillStyle = gradient;
                context.fillRect(0, 0, width, height);
            });
            context.globalCompositeOperation = 'source-over';
        };

        // Film-reel planets rotate and drift like faint objects in space.
        const drawFilmReel = (planet, time) => {
            const x = planet.x * width + Math.sin(time * .00007 * elementSpeed + planet.phase) * 18;
            const y = planet.y * height + Math.cos(time * .00006 * elementSpeed + planet.phase) * 14;
            context.save();
            context.translate(x, y);
            context.rotate(time * .00008 * planet.speed * elementSpeed);
            context.strokeStyle = rgba(colors.text, elementOpacity);
            context.lineWidth = 1;
            context.beginPath();
            context.arc(0, 0, planet.radius, 0, Math.PI * 2);
            context.arc(0, 0, planet.radius * .34, 0, Math.PI * 2);
            context.stroke();
            for (let index = 0; index < 5; index += 1) {
                const angle = (index / 5) * Math.PI * 2;
                const holeX = Math.cos(angle) * planet.radius * .68;
                const holeY = Math.sin(angle) * planet.radius * .68;
                context.beginPath();
                context.arc(holeX, holeY, planet.radius * .10, 0, Math.PI * 2);
                context.stroke();
            }
            context.restore();
        };

        // Orbit rings are editing tracks with tiny moving clip blocks.
        const drawOrbit = (orbit, time) => {
            context.save();
            context.translate(orbit.x * width, orbit.y * height);
            context.rotate(-.12);
            context.strokeStyle = rgba(colors.text, elementOpacity * .55);
            context.lineWidth = 1;
            context.beginPath();
            context.ellipse(0, 0, orbit.rx, orbit.ry, 0, 0, Math.PI * 2);
            context.stroke();
            const progress = (time * .000025 * elementSpeed + orbit.phase) % 1;
            const blockX = Math.cos(progress * Math.PI * 2) * orbit.rx;
            const blockY = Math.sin(progress * Math.PI * 2) * orbit.ry;
            context.fillStyle = rgba(colors.cyan, elementOpacity);
            context.fillRect(blockX - 9, blockY - 4, 18, 8);
            context.restore();
        };

        // A slow playhead line and ticking timecode cross the screen.
        const drawPlayhead = (time) => {
            const progress = .5 + Math.sin(time * .00008 * playheadSpeed) * .5;
            const x = width * (.12 + progress * .76);
            context.strokeStyle = rgba(colors.text, elementOpacity * .75);
            context.lineWidth = 1;
            context.beginPath();
            context.moveTo(x, 0);
            context.lineTo(x, height);
            context.stroke();
            context.save();
            context.translate(x, height * .48);
            context.rotate(Math.PI / 4);
            context.fillStyle = rgba(colors.coral, elementOpacity * 1.25);
            context.fillRect(-5, -5, 10, 10);
            context.restore();
            context.fillStyle = rgba(colors.text, elementOpacity * 1.2);
            context.font = '10px "JetBrains Mono", monospace';
            context.fillText(`00:00:${String(5 + Math.floor(time / 1000) % 5).padStart(2, '0')}`, x + 12, height * .48 - 12);
        };

        // A faint REC dot and viewfinder corners sit in the top-right corner.
        const drawRec = (time) => {
            const x = width - 70;
            const y = 52;
            context.strokeStyle = rgba(colors.text, elementOpacity * .8);
            context.lineWidth = 1;
            context.beginPath();
            context.moveTo(x - 24, y - 18);
            context.lineTo(x - 24, y - 8);
            context.moveTo(x - 24, y + 18);
            context.lineTo(x - 24, y + 8);
            context.moveTo(x + 24, y - 18);
            context.lineTo(x + 24, y - 8);
            context.moveTo(x + 24, y + 18);
            context.lineTo(x + 24, y + 8);
            context.stroke();
            context.fillStyle = rgba(colors.red, Math.sin(time * .006) > 0 ? elementOpacity * 1.5 : elementOpacity * .35);
            context.beginPath();
            context.arc(x - 12, y, 3, 0, Math.PI * 2);
            context.fill();
            context.fillStyle = rgba(colors.text, elementOpacity);
            context.font = '9px "JetBrains Mono", monospace';
            context.fillText('REC', x - 4, y + 3);
        };

        // Small bottom-edge bars create a subtle audio waveform.
        const drawWaveform = (time) => {
            const barCount = compactScreen ? 28 : 72;
            const gap = width / barCount;
            for (let index = 0; index < barCount; index += 1) {
                const wave = .5 + Math.sin(time * .001 * elementSpeed + index * .42) * .5;
                const barHeight = 5 + wave * 18;
                context.fillStyle = rgba(index % 3 === 0 ? colors.cyan : colors.green, elementOpacity * .6);
                context.fillRect(index * gap, height - barHeight - 12, Math.max(1, gap * .32), barHeight);
            }
        };

        // A rare film-strip comet appears only occasionally.
        const drawFilmStrip = (time) => {
            if (!filmStrip && Math.random() < .0007) {
                filmStrip = {
                    x: -120,
                    y: height * (.18 + Math.random() * .55),
                    life: 0,
                };
            }
            if (!filmStrip) return;
            filmStrip.life += 1;
            const x = filmStrip.x + filmStrip.life * .7 * filmStripSpeed;
            const y = filmStrip.y + Math.sin(filmStrip.life * .025) * 24;
            context.save();
            context.translate(x, y);
            context.rotate(-.22);
            context.strokeStyle = rgba(colors.text, elementOpacity * .8);
            context.strokeRect(0, 0, 90, 32);
            for (let index = 0; index < 5; index += 1) {
                context.fillRect(index * 18 + 4, 4, 8, 5);
                context.fillRect(index * 18 + 4, 23, 8, 5);
            }
            context.restore();
            if (x > width + 150) filmStrip = null;
        };

        const drawFrame = (time) => {
            context.clearRect(0, 0, width, height);
            drawNebulae(time);
            drawStars(time);
            planets.forEach((planet) => drawFilmReel(planet, time));
            orbits.forEach((orbit) => drawOrbit(orbit, time));
            drawPlayhead(time);
            drawRec(time);
            drawWaveform(time);
            drawFilmStrip(time);
        };

        const animate = (time) => {
            if (!running) return;
            drawFrame(time);
            frameId = window.requestAnimationFrame(animate);
        };

        // Stop the animation loop while the tab is hidden.
        const start = () => {
            if (running || reducedMotion || document.hidden) return;
            running = true;
            frameId = window.requestAnimationFrame(animate);
        };

        const stop = () => {
            running = false;
            window.cancelAnimationFrame(frameId);
        };

        window.addEventListener('resize', resizeCanvas);
        window.addEventListener('scroll', () => {
            scrollOffset = window.scrollY;
        }, { passive: true });
        window.addEventListener('pointermove', (event) => {
            mouseX = event.clientX / Math.max(width, 1);
            mouseY = event.clientY / Math.max(height, 1);
        }, { passive: true });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) stop();
            else start();
        });

        resizeCanvas();
        if (reducedMotion) drawStaticStars();
        else start();
    };

    setupSpaceBackground();

    const timeElement = document.getElementById('local-time');
    const dateElement = document.getElementById('local-date');

    const updateLocalTime = () => {
        const now = new Date();
        const time = new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        }).format(now);
        const date = new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            day: '2-digit',
            month: 'short',
        }).format(now);

        if (timeElement) timeElement.textContent = `${time} IST`;
        if (dateElement) dateElement.textContent = date;

        const footerTime = document.getElementById('footer-local-time');
        if (footerTime) footerTime.textContent = `${time} IST`;
    };

    updateLocalTime();
    window.setInterval(updateLocalTime, 30000);

    const updateHeader = () => {
        header?.classList.toggle('is-scrolled', window.scrollY > 24);
    };

    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });

    // Beginner note: IntersectionObserver watches each item and adds a class
    // only when it enters the viewport. CSS handles the transform and opacity.
    const setupScrollReveal = () => {
        const groups = [
            [...document.querySelectorAll('[data-film-reveal]:not(#intro), [data-reveal]')],
            [...document.querySelectorAll('.work-heading')],
            [...document.querySelectorAll('.story-heading')],
            [...document.querySelectorAll('.poster-card')],
            [...document.querySelectorAll('.timeline-entry')],
            [...document.querySelectorAll('.footer-column')],
            [...document.querySelectorAll('.contact-main > *')],
        ];

        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!('IntersectionObserver' in window) || reducedMotion) {
            groups.flat().forEach((item) => item.classList.add('is-reveal-visible'));
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-reveal-visible');
                observer.unobserve(entry.target);
            });
        }, { threshold: .14, rootMargin: '0px 0px -8% 0px' });

        // Items in each group get a small stagger, but every animation remains
        // a simple fade plus upward slide.
        groups.forEach((items) => {
            items.forEach((item, index) => {
                item.classList.add('reveal-ready');
                item.style.transitionDelay = `${Math.min(index * 90, 360)}ms`;
                observer.observe(item);
            });
        });
    };

    setupScrollReveal();

    const roleNames = [
        'Graphic Designer',
        'Video Editor',
        'Reels Editor',
        'Thumbnail Designer',
        'Content Creator',
    ];
    const roleNotepad = document.querySelector('.role-notepad');
    const roleText = document.getElementById('role-text');
    const roleCounter = document.getElementById('role-counter');
    let roleIndex = 0;

    const roleClapperboard = document.querySelector('.clapperboard');
    if (roleClapperboard && roleText && roleCounter && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.setInterval(() => {
            roleIndex = (roleIndex + 1) % roleNames.length;
            roleClapperboard.classList.remove('is-clapping');
            void roleClapperboard.offsetWidth;
            roleClapperboard.classList.add('is-clapping');

            window.setTimeout(() => {
                roleText.textContent = roleNames[roleIndex];
                roleCounter.textContent = `${String(roleIndex + 1).padStart(2, '0')} / 05`;
            }, 280);
        }, 2500);
    }

    const abilityModal = document.getElementById('ability-modal');
    const abilityOpen = document.getElementById('ability-open');
    let abilityTrigger = null;

    const closeAbility = () => {
        if (!abilityModal) return;
        abilityModal.hidden = true;
        document.body.classList.remove('modal-open');
        abilityTrigger?.focus();
    };

    abilityOpen?.addEventListener('click', () => {
        if (!abilityModal) return;
        abilityTrigger = abilityOpen;
        abilityModal.hidden = false;
        document.body.classList.add('modal-open');
        abilityModal.querySelector('.ability-close')?.focus();
    });

    abilityModal?.querySelectorAll('[data-ability-close]').forEach((element) => {
        element.addEventListener('click', closeAbility);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && abilityModal && !abilityModal.hidden) closeAbility();
    });

    const doorsStage = document.querySelector('.doors-stage');
    const doorItems = [...document.querySelectorAll('.door-item')];
    const doorDetail = document.getElementById('door-detail');
    const doorName = document.getElementById('door-name');
    const doorSubtitle = document.getElementById('door-subtitle');
    const doorChecklist = document.getElementById('door-checklist');
    const doorBack = document.getElementById('door-back');

    const fallbackDoors = [
        { name: 'Video Editor', subtitle: 'Rhythm, pacing and visual storytelling', items: ['Short-form reel editing', 'Travel and vlog films', 'Pacing and colour refinement', 'Platform-ready exports'] },
        { name: 'Graphic Designer', subtitle: 'Posters, thumbnails and visual identity', items: ['Posters and thumbnails', 'Social media creatives', 'Typography and hierarchy', 'Photoshop composition'] },
        { name: 'Social Media Designer', subtitle: 'Formats built for attention and consistency', items: ['Feed and story formats', 'Campaign visual sets', 'Consistent content styling', 'Platform-specific exports'] },
    ];

    const readCategory = (index) => {
        const node = document.querySelector(`#door-category-data [data-category-index="${index}"]`);
        if (!node) return fallbackDoors[index] || fallbackDoors[0];
        return {
            name: node.dataset.name,
            subtitle: node.dataset.subtitle,
            items: [...node.querySelectorAll('i')].map((item) => item.textContent),
        };
    };

    const closeDoors = () => {
        doorsStage?.classList.remove('is-selected');
        doorItems.forEach((door) => door.classList.remove('is-selected'));
        if (doorDetail) {
            doorDetail.hidden = true;
            doorDetail.classList.remove('is-visible');
        }
    };

    let selectedDoorSlug = '';
    let selectedDoorName = '';

    doorItems.forEach((door) => {
        door.addEventListener('click', () => {
            selectedDoorSlug = door.dataset.slug || fallbackDoors[Number(door.dataset.category || 0)]?.name.toLowerCase().replace(/\s+/g, '-') || '';
            selectedDoorName = door.dataset.name || fallbackDoors[Number(door.dataset.category || 0)]?.name || 'Work gallery';
        });
    });

    const gallery = document.getElementById('work-gallery');
    const galleryTitle = document.getElementById('gallery-title');
    const galleryKicker = document.getElementById('gallery-kicker');
    const galleryBack = document.getElementById('gallery-back');
    const doorEnter = document.getElementById('door-enter');

    const openGallery = () => {
        if (!gallery) return;

        gallery.hidden = false;
        gallery.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (galleryTitle) galleryTitle.textContent = selectedDoorName || 'Work gallery';
        if (galleryKicker) galleryKicker.textContent = 'Selected work';

        const cards = [...gallery.querySelectorAll('.gallery-card')];
        let matches = 0;
        cards.forEach((card) => {
            const matchesCategory = !selectedDoorSlug || card.dataset.projectCategory === selectedDoorSlug;
            card.hidden = !matchesCategory;
            if (matchesCategory) matches += 1;
        });

        if (!matches) {
            if (galleryTitle) galleryTitle.textContent = selectedDoorName || 'Work gallery';
            const grid = gallery.querySelector('.gallery-grid');
            if (grid && !grid.querySelector('.gallery-empty')) {
                grid.insertAdjacentHTML('beforeend', '<div class="gallery-empty"><p>[Placeholder — add projects for this category]</p></div>');
            }
        } else {
            gallery.querySelector('.gallery-empty')?.remove();
        }

        gallery.querySelector('.gallery-back')?.focus({ preventScroll: true });
    };

    doorEnter?.addEventListener('click', openGallery);

    galleryBack?.addEventListener('click', () => {
        if (!gallery) return;
        gallery.hidden = true;
        document.getElementById('doors')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    const lightbox = document.getElementById('project-lightbox');
    const lightboxMedia = document.getElementById('lightbox-media');
    const lightboxTitle = document.getElementById('lightbox-title');
    const lightboxDescription = document.getElementById('lightbox-description');
    let lightboxTrigger = null;

    const closeLightbox = () => {
        if (!lightbox) return;
        lightbox.hidden = true;
        document.body.classList.remove('modal-open');
        if (lightboxMedia) lightboxMedia.innerHTML = '';
        lightboxTrigger?.focus();
    };

    gallery?.querySelectorAll('.gallery-open').forEach((button) => {
        button.addEventListener('click', () => {
            if (!lightbox || !lightboxMedia) return;
            const card = button.closest('.gallery-card');
            if (!card) return;

            lightboxTrigger = button;
            if (lightboxTitle) lightboxTitle.textContent = card.dataset.projectTitle || 'Untitled project';
            if (lightboxDescription) lightboxDescription.textContent = card.dataset.projectDescription || '';

            const video = card.dataset.projectVideo;
            const image = card.dataset.projectImage;
            if (video) {
                if (video.includes('youtu.be/')) {
                    lightboxMedia.innerHTML = `<iframe src="https://www.youtube.com/embed/${video.split('youtu.be/')[1].split('?')[0]}" title="${card.dataset.projectTitle || 'Project video'}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
                } else if (video.includes('youtube.com/watch')) {
                    lightboxMedia.innerHTML = `<iframe src="https://www.youtube.com/embed/${new URL(video).searchParams.get('v')}" title="${card.dataset.projectTitle || 'Project video'}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
                } else if (video.includes('vimeo.com')) {
                    const vimeoId = video.split('/').filter(Boolean).pop();
                    lightboxMedia.innerHTML = `<iframe src="https://player.vimeo.com/video/${vimeoId}" title="${card.dataset.projectTitle || 'Project video'}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
                } else {
                    lightboxMedia.innerHTML = `<video src="${video}" controls autoplay playsinline></video>`;
                }
            } else if (image) {
                lightboxMedia.innerHTML = `<img src="${image}" alt="${card.dataset.projectTitle || 'Project'} zoomed view">`;
            }

            lightbox.hidden = false;
            document.body.classList.add('modal-open');
            lightbox.querySelector('.lightbox-close')?.focus();
        });
    });

    lightbox?.querySelectorAll('[data-lightbox-close]').forEach((element) => {
        element.addEventListener('click', closeLightbox);
    });

    const storyEntries = [...document.querySelectorAll('.story-entry')];
    const storyYear = document.getElementById('story-year');
    const storyCounter = document.getElementById('story-counter');
    const storyProgress = document.getElementById('story-progress');

    const activateStoryEntry = (entry) => {
        if (!entry) return;
        storyEntries.forEach((item) => item.classList.remove('is-active'));
        entry.classList.add('is-active');

        const index = Number(entry.dataset.index || 1);
        if (storyYear) {
            storyYear.classList.add('is-changing');
            window.setTimeout(() => {
                storyYear.textContent = entry.dataset.year || '2025';
                storyYear.classList.remove('is-changing');
            }, 170);
        }
        if (storyCounter) storyCounter.textContent = `${String(index).padStart(2, '0')} / 05`;
        if (storyProgress) storyProgress.style.width = `${index * 20}%`;
    };

    if ('IntersectionObserver' in window && storyEntries.length) {
        const storyObserver = new IntersectionObserver((entries) => {
            const visible = entries
                .filter((entry) => entry.isIntersecting)
                .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
            if (visible) activateStoryEntry(visible.target);
        }, { root: null, threshold: [0.35, 0.55, 0.75] });

        storyEntries.forEach((entry) => storyObserver.observe(entry));
    }

    const contactModal = document.getElementById('contact-modal');
    const hireOpen = document.getElementById('hire-open');
    const footerHireOpen = document.getElementById('footer-hire-open');
    const scrollTopButton = document.getElementById('scroll-top');
    const footerTime = document.getElementById('footer-local-time');
    let contactTrigger = null;

    const closeContactModal = () => {
        if (!contactModal) return;
        contactModal.hidden = true;
        document.body.classList.remove('modal-open');
        contactTrigger?.focus();
    };

    const openContactModal = (trigger) => {
        if (!contactModal) return;
        contactTrigger = trigger;
        contactModal.hidden = false;
        document.body.classList.add('modal-open');
        contactModal.querySelector('.contact-modal-close')?.focus();
    };

    hireOpen?.addEventListener('click', () => openContactModal(hireOpen));
    footerHireOpen?.addEventListener('click', () => openContactModal(footerHireOpen));
    contactModal?.querySelectorAll('[data-contact-close]').forEach((element) => {
        element.addEventListener('click', closeContactModal);
    });

    scrollTopButton?.addEventListener('click', () => {
        document.getElementById('intro')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    if (footerTime && timeElement) footerTime.textContent = timeElement.textContent;

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            if (lightbox && !lightbox.hidden) closeLightbox();
            if (contactModal && !contactModal.hidden) closeContactModal();
            if (abilityModal && !abilityModal.hidden) closeAbility();
            if (toolkitModal && !toolkitModal.hidden) closeToolkit();
            if (workGallery && !workGallery.hidden) closeWorkGallery();
        }
    });

    const roundMenuButton = document.getElementById('round-menu-button');
    const menuOverlay = document.getElementById('menu-overlay');
    const menuOverlayClose = document.getElementById('menu-overlay-close');
    const overlayNav = menuOverlay?.querySelector('.overlay-nav');

    const closeMenuOverlay = () => {
        menuOverlay?.classList.remove('is-open');
        menuOverlay?.setAttribute('aria-hidden', 'true');
        roundMenuButton?.setAttribute('aria-expanded', 'false');
        roundMenuButton?.setAttribute('aria-label', 'Open navigation');
        document.body.classList.remove('modal-open');
        roundMenuButton?.focus();
    };

    const openMenuOverlay = () => {
        menuOverlay?.classList.add('is-open');
        menuOverlay?.setAttribute('aria-hidden', 'false');
        roundMenuButton?.setAttribute('aria-expanded', 'true');
        roundMenuButton?.setAttribute('aria-label', 'Close navigation');
        document.body.classList.add('modal-open');
        menuOverlayClose?.focus();
    };

    roundMenuButton?.addEventListener('click', () => {
        if (menuOverlay?.classList.contains('is-open')) closeMenuOverlay();
        else openMenuOverlay();
    });
    menuOverlayClose?.addEventListener('click', closeMenuOverlay);
    overlayNav?.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', closeMenuOverlay);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && menuOverlay?.classList.contains('is-open')) {
            closeMenuOverlay();
        }
    });

    // Lenis makes wheel/trackpad scrolling smooth. If the CDN fails or the
    // constructor throws, the fallback below uses normal browser scrolling.
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        let lenis = null;
        if (window.Lenis) {
            try {
                lenis = new window.Lenis({
                    duration: 1.1,
                    easing: (value) => Math.min(1, 1.001 - Math.pow(2, -10 * value)),
                    smoothWheel: true,
                    touchMultiplier: 1.4,
                });
            } catch (error) {
                console.warn('Lenis failed to initialize; using normal smooth scrolling.', error);
            }
        }

        if (lenis) {
            window.portfolioLenis = lenis;
            try {
                lenis.on('scroll', () => {
                    if (window.ScrollTrigger) window.ScrollTrigger.update();
                });
            } catch (error) {
                console.warn('Lenis scroll sync failed; ScrollTrigger will use normal scroll events.', error);
            }

            const raf = (time) => {
                lenis.raf(time);
                window.requestAnimationFrame(raf);
            };
            window.requestAnimationFrame(raf);

            document.querySelectorAll('a[href^="#"]').forEach((link) => {
                link.addEventListener('click', (event) => {
                    const href = link.getAttribute('href');
                    const target = href ? document.querySelector(href) : null;
                    if (!target) return;
                    event.preventDefault();
                    lenis.scrollTo(target, { offset: -20, duration: 1.2 });
                    closeMenuOverlay();
                });
            });
        } else {
            document.querySelectorAll('a[href^="#"]').forEach((link) => {
                link.addEventListener('click', (event) => {
                    const href = link.getAttribute('href');
                    const target = href ? document.querySelector(href) : null;
                    if (!target) return;
                    event.preventDefault();
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                });
            });
        }

        // Light hero parallax: only transform values are updated.
        const introCopy = document.querySelector('.intro-copy');
        const introPortrait = document.querySelector('.intro-portrait');
        if (window.gsap && introCopy && introPortrait) {
            const copyY = window.gsap.quickTo(introCopy, 'y', { duration: .8, ease: 'power3.out' });
            const portraitY = window.gsap.quickTo(introPortrait, 'y', { duration: .8, ease: 'power3.out' });
            window.addEventListener('scroll', () => {
                const progress = Math.min(window.scrollY / Math.max(window.innerHeight, 1), 1);
                copyY(progress * -18);
                portraitY(progress * 12);
            }, { passive: true });
        }
    }

    // The fixed portrait follows a scrubbed camera path across the full page.
    const setupScrollDrivenPortrait = () => {
        const cameraVisual = document.getElementById('camera-visual');
        const cameraFrame = document.getElementById('camera-frame');
        const cameraPhoto = document.getElementById('camera-photo');
        if (!cameraVisual || !cameraFrame) return;

        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const compactScreen = window.matchMedia('(max-width: 700px)').matches;

        const useCameraFallback = () => {
            if (!cameraPhoto) return;
            const fallbackSource = cameraPhoto.dataset.fallbackSrc;
            if (!fallbackSource || cameraPhoto.src.endsWith(fallbackSource)) return;
            cameraPhoto.src = fallbackSource;
        };
        cameraPhoto?.addEventListener('error', useCameraFallback);
        if (cameraPhoto?.complete && cameraPhoto.naturalWidth === 0) useCameraFallback();

        if (reducedMotion || compactScreen || !window.gsap || !window.ScrollTrigger) {
            cameraVisual.classList.add('is-static');
            if (window.gsap) window.gsap.set(cameraFrame, CAMERA_PATH.initial);
            return;
        }

        window.gsap.registerPlugin(window.ScrollTrigger);
        window.gsap.set(cameraFrame, CAMERA_PATH.initial);

        const cameraTimeline = window.gsap.timeline({
            scrollTrigger: {
                trigger: document.body,
                start: 'top top',
                end: 'bottom bottom',
                scrub: 1,
                invalidateOnRefresh: true,
            },
        });

        cameraTimeline
            .to(cameraFrame, { ...CAMERA_PATH.panRight, duration: .15, ease: 'none' })
            .to(cameraFrame, { ...CAMERA_PATH.blurIn, duration: .15, ease: 'none' })
            .to(cameraFrame, { ...CAMERA_PATH.faceClose, duration: .25, ease: 'none' })
            .to(cameraFrame, { ...CAMERA_PATH.tiltStart, duration: .05, ease: 'none' })
            .to(cameraFrame, { ...CAMERA_PATH.tiltLeft, duration: .20, ease: 'none' })
            .to(cameraFrame, { ...CAMERA_PATH.returnNear, duration: .10, ease: 'none' })
            .to(cameraFrame, { ...CAMERA_PATH.returnStart, duration: .10, ease: 'none' });

        window.ScrollTrigger.refresh();
    };

    setupScrollDrivenPortrait();

    const countdownLoader = document.getElementById('countdown-loader');
    const countdownNumber = document.getElementById('countdown-number');
    const portraitFrame = document.querySelector('.portrait-frame');
    const portraitPhotoLayer = document.querySelector('.portrait-photo-layer');
    const portraitReel = document.querySelector('.portrait-reel');
    const portraitSweep = document.querySelector('.portrait-sweep');
    const portraitImage = document.querySelector('.intro-portrait img');
    const introPortrait = document.querySelector('.intro-portrait');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    const usePortraitFallback = () => {
        if (!portraitImage) return;
        const fallbackSource = portraitImage.dataset.fallbackSrc;
        if (!fallbackSource || portraitImage.src.endsWith(fallbackSource)) return;
        portraitImage.src = fallbackSource;
    };

    portraitImage?.addEventListener('error', usePortraitFallback);
    if (portraitImage?.complete && portraitImage.naturalWidth === 0) usePortraitFallback();

    // Hero text reveal: each existing line animates in sequence.
    const setupHeroTextReveal = () => {
        const heroItems = [
            document.querySelector('.intro-label'),
            document.querySelector('.intro-copy h1'),
            document.querySelector('.clapperboard'),
            document.querySelector('.intro-actions'),
        ].filter(Boolean);

        if (reducedMotion || !window.gsap) {
            heroItems.forEach((item) => {
                item.style.opacity = '1';
                item.style.transform = 'none';
            });
            return;
        }

        window.gsap.fromTo(heroItems,
            { y: 26, opacity: 0 },
            {
                y: 0,
                opacity: 1,
                duration: .72,
                stagger: .12,
                ease: 'power3.out',
            }
        );
    };

    // Parallax strengths: photo 8px/6px, ring 14px/10px, tilt 4 degrees.
    const setupPortraitParallax = () => {
        if (!window.gsap || !introPortrait || !portraitPhotoLayer || !portraitReel || !finePointer || reducedMotion) return;

        const photoX = window.gsap.quickTo(portraitPhotoLayer, 'x', { duration: .45, ease: 'power3.out' });
        const photoY = window.gsap.quickTo(portraitPhotoLayer, 'y', { duration: .45, ease: 'power3.out' });
        const photoRotateX = window.gsap.quickTo(portraitPhotoLayer, 'rotationX', { duration: .45, ease: 'power3.out' });
        const photoRotateY = window.gsap.quickTo(portraitPhotoLayer, 'rotationY', { duration: .45, ease: 'power3.out' });
        const ringX = window.gsap.quickTo(portraitReel, 'x', { duration: .55, ease: 'power3.out' });
        const ringY = window.gsap.quickTo(portraitReel, 'y', { duration: .55, ease: 'power3.out' });

        const resetPortrait = () => {
            photoX(0);
            photoY(0);
            photoRotateX(0);
            photoRotateY(0);
            ringX(0);
            ringY(0);
            portraitPhotoLayer.classList.remove('is-animating');
            portraitReel.classList.remove('is-animating');
        };

        introPortrait.addEventListener('pointermove', (event) => {
            const rect = introPortrait.getBoundingClientRect();
            const normalizedX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            const normalizedY = ((event.clientY - rect.top) / rect.height) * 2 - 1;

            portraitPhotoLayer.classList.add('is-animating');
            portraitReel.classList.add('is-animating');
            photoX(normalizedX * -8);
            photoY(normalizedY * -6);
            photoRotateY(normalizedX * 4);
            photoRotateX(normalizedY * -4);
            ringX(normalizedX * 14);
            ringY(normalizedY * 10);
        });
        introPortrait.addEventListener('pointerleave', resetPortrait);
    };

    // Tuning: reveal duration 1.2s, scale 1.08, float 6px in a 6s loop.
    const startPortraitAnimation = () => {
        if (!portraitFrame) return;

        if (reducedMotion) {
            if (window.gsap) {
                window.gsap.set([portraitFrame, portraitPhotoLayer, portraitReel, portraitSweep], {
                    x: 0,
                    y: 0,
                    scale: 1,
                    rotationX: 0,
                    rotationY: 0,
                    opacity: 1,
                    clipPath: 'inset(0 0 0 0)',
                });
            }
            return;
        }

        if (window.gsap) {
            portraitFrame.classList.add('is-animating');
            portraitSweep?.classList.add('is-animating');
            window.gsap.set(portraitFrame, {
                clipPath: 'inset(100% 0 0 0)',
                opacity: 0,
                scale: 1.08,
            });
            window.gsap.set(portraitSweep, { xPercent: -180, opacity: 0 });

            window.gsap.to(portraitFrame, {
                clipPath: 'inset(0 0 0 0)',
                opacity: 1,
                scale: 1,
                duration: 1.2,
                ease: 'power3.out',
                onComplete: () => {
                    window.gsap.to(portraitFrame, {
                        y: -6,
                        duration: 3,
                        ease: 'sine.inOut',
                        repeat: -1,
                        yoyo: true,
                    });

                    // Sweep duration is 1.1s; repeatDelay 6.9s gives an 8s cycle.
                    const sweepTimeline = window.gsap.timeline({
                        repeat: -1,
                        repeatDelay: 6.9,
                    });
                    sweepTimeline
                        .to(portraitSweep, {
                            xPercent: 180,
                            opacity: .16,
                            duration: .55,
                            ease: 'power2.in',
                        })
                        .to(portraitSweep, {
                            opacity: 0,
                            duration: .55,
                            ease: 'power2.out',
                        });

                    setupPortraitParallax();
                },
            });
        } else {
            portraitFrame.classList.add('is-fallback-reveal');
            portraitSweep?.classList.add('is-fallback-sweep');
            window.setTimeout(() => {
                portraitFrame.classList.add('is-floating');
            }, 1200);
        }
    };

    if (countdownLoader && countdownNumber && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        let countdown = 3;
        countdownNumber.textContent = String(countdown);
        const countdownTimer = window.setInterval(() => {
            countdown -= 1;
            if (countdown > 0) {
                countdownNumber.textContent = String(countdown);
                countdownNumber.animate(
                    [{ transform: 'scale(.75)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
                    { duration: 300, easing: 'ease-out' }
                );
            } else {
                window.clearInterval(countdownTimer);
                countdownLoader.classList.add('is-finished');
                setupHeroTextReveal();
                startPortraitAnimation();
            }
        }, 850);
    } else if (countdownLoader) {
        countdownLoader.classList.add('is-finished');
        setupHeroTextReveal();
        startPortraitAnimation();
    }

    const toolkitModal = document.getElementById('toolkit-card');
    const toolkitOpen = document.getElementById('toolkit-open');
    let toolkitTrigger = null;

    const closeToolkit = () => {
        if (!toolkitModal) return;
        toolkitModal.hidden = true;
        document.body.classList.remove('modal-open');
        toolkitTrigger?.focus();
    };

    toolkitOpen?.addEventListener('click', () => {
        if (!toolkitModal) return;
        toolkitTrigger = toolkitOpen;
        toolkitModal.hidden = false;
        document.body.classList.add('modal-open');
        toolkitModal.querySelector('.toolkit-close')?.focus();
    });

    toolkitModal?.querySelectorAll('[data-toolkit-close]').forEach((element) => {
        element.addEventListener('click', closeToolkit);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && toolkitModal && !toolkitModal.hidden) closeToolkit();
    });

    const posterGrid = document.getElementById('poster-grid');
    const posterCards = [...document.querySelectorAll('.poster-card')];
    const workGallery = document.getElementById('work-gallery');
    const workGalleryTitle = document.getElementById('gallery-title');

    // 3D card tilt: desktop only, with a soft reset when the pointer leaves.
    const setupCardTilt = () => {
        if (reducedMotion || !window.gsap || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

        posterCards.forEach((card) => {
            const rotateX = window.gsap.quickTo(card, 'rotationX', { duration: .35, ease: 'power3.out' });
            const rotateY = window.gsap.quickTo(card, 'rotationY', { duration: .35, ease: 'power3.out' });
            const liftY = window.gsap.quickTo(card, 'y', { duration: .35, ease: 'power3.out' });

            card.addEventListener('pointermove', (event) => {
                const rect = card.getBoundingClientRect();
                const normalizedX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
                const normalizedY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
                card.classList.add('is-tilting');
                rotateX(normalizedY * -5);
                rotateY(normalizedX * 5);
                liftY(-6);
            });
            card.addEventListener('pointerleave', () => {
                rotateX(0);
                rotateY(0);
                liftY(0);
                card.classList.remove('is-tilting');
            });
        });
    };

    setupCardTilt();

    // Gallery cards fly from depth and settle with staggered transform/opacity motion.
    const setupGalleryDepth = () => {
        if (!workGallery || reducedMotion || !window.gsap) return;
        const cards = [...workGallery.querySelectorAll('.gallery-card:not([hidden])')];
        cards.forEach((card, index) => {
            if (card.dataset.depthAnimated === 'true') return;
            card.dataset.depthAnimated = 'true';
            card.classList.add('is-depth-visible');
            window.gsap.fromTo(card,
                {
                    opacity: 0,
                    z: -420,
                    rotationX: index % 2 === 0 ? 18 : -14,
                    rotationY: index % 3 === 0 ? -22 : 18,
                },
                {
                    opacity: 1,
                    z: 0,
                    rotationX: 0,
                    rotationY: 0,
                    duration: .82,
                    delay: index * .08,
                    ease: 'power3.out',
                }
            );
        });
    };

    posterCards.forEach((card) => {
        card.addEventListener('click', () => {
            if (!posterGrid || !workGallery) return;

            posterGrid.classList.add('is-expanding');
            posterCards.forEach((item) => item.classList.remove('is-selected'));
            card.classList.add('is-selected');

            const slug = card.dataset.categorySlug || '';
            const name = card.dataset.categoryName || 'Work gallery';
            if (workGalleryTitle) workGalleryTitle.textContent = name;

            const projectCards = [...workGallery.querySelectorAll('.gallery-card')];
            let matchCount = 0;
            projectCards.forEach((project) => {
                const matches = project.dataset.projectCategory === slug;
                project.hidden = !matches;
                if (matches) matchCount += 1;
            });

            const grid = workGallery.querySelector('.gallery-grid');
            workGallery.querySelector('.gallery-empty')?.remove();
            if (matchCount === 0 && grid && !grid.querySelector('.gallery-empty')) {
                grid.insertAdjacentHTML('beforeend', '<div class="gallery-empty"><p>[Placeholder — add projects for this category]</p></div>');
            }

            window.setTimeout(() => {
                workGallery.hidden = false;
                workGallery.classList.add('is-open');
                document.body.classList.add('modal-open');
                setupGalleryDepth();
                workGallery.querySelector('.gallery-back')?.focus({ preventScroll: true });
            }, 420);
        });
    });

    const closeWorkGallery = () => {
        if (!workGallery) return;
        workGallery.classList.remove('is-open');
        workGallery.hidden = true;
        posterGrid?.classList.remove('is-expanding');
        posterCards.forEach((item) => item.classList.remove('is-selected'));
        document.body.classList.remove('modal-open');
    };

    document.getElementById('gallery-back')?.addEventListener('click', closeWorkGallery);

    const timelineEditor = document.getElementById('timeline-editor');
    const timelinePlayhead = document.getElementById('timeline-playhead');
    const timelineEntries = [...document.querySelectorAll('.timeline-entry')];

    const activateTimelineEntry = (entry) => {
        if (!entry) return;
        timelineEntries.forEach((item) => item.classList.toggle('is-active', item === entry));
    };

    const moveTimelinePlayhead = () => {
        if (!timelineEditor || !timelinePlayhead) return;
        const rect = timelineEditor.getBoundingClientRect();
        const travel = Math.max(0, timelineEditor.offsetHeight - timelinePlayhead.offsetHeight);
        const progress = Math.max(0, Math.min(1,
            (window.innerHeight * .55 - rect.top) / Math.max(rect.height, 1)
        ));
        timelinePlayhead.style.transform = `translate(-50%, ${progress * travel}px)`;
    };

    let timelineFrame = 0;
    const queueTimelineMarker = () => {
        window.cancelAnimationFrame(timelineFrame);
        timelineFrame = window.requestAnimationFrame(moveTimelinePlayhead);
    };

    window.addEventListener('scroll', queueTimelineMarker, { passive: true });
    window.addEventListener('resize', queueTimelineMarker);

    timelineEntries.forEach((entry) => {
        entry.addEventListener('click', () => activateTimelineEntry(entry));
        entry.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                activateTimelineEntry(entry);
            }
        });
    });

    if ('IntersectionObserver' in window && timelineEntries.length) {
        const entryObserver = new IntersectionObserver((entries) => {
            const visible = entries
                .filter((item) => item.isIntersecting)
                .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
            if (visible) activateTimelineEntry(visible.target);
        }, { threshold: [.35, .55, .75] });
        timelineEntries.forEach((entry) => entryObserver.observe(entry));
    }

    activateTimelineEntry(timelineEntries[0]);
    queueTimelineMarker();
});
