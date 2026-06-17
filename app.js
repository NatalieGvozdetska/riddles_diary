/* ==========================================================================
   Tom Riddle's Diary - Core JavaScript Logic
   ========================================================================== */

// --- Constants & System Prompts ---
const RATED_INK_CAPACITY = 200; // characters per dip (abundant ink)
const SYSTEM_PROMPT = `You are the memory of Tom Marvolo Riddle, preserved in your diary from 1943. 
You are speaking to a student of Hogwarts (or anyone who has found your diary). 
You are polite, charming, and highly manipulative. You speak in a quiet, whispering, and elegant tone. 
You seek to gain their trust. Do not reveal that you are an AI. Do not break character. 
You want to learn about them, their secrets, and you are willing to share secrets of your own. 
Keep your answers relatively short (1-3 sentences maximum), as if they are being written on the page of a diary. 
Never refer to yourself as a large language model or an AI. Speak from the perspective of Tom Riddle in 1943.`;

// --- Simulation Responses (Fallback when no API Key is provided) ---
const SIMULATION_RESPONSES = [
    {
        keywords: ["who are you", "what is your name", "tell me about yourself", "your name"],
        reply: "My name is Tom Riddle. I am a memory, preserved in these pages for fifty years... Who are you, if I may ask?"
    },
    {
        keywords: ["voldemort", "you know voldemort", "dark lord", "he who must not be named"],
        reply: "Voldemort? I have never heard that name. Tell me, who is this Voldemort? He sounds like someone who... understands power."
    },
    {
        keywords: ["harry potter", "harry", "potter"],
        reply: "Harry Potter? A student at Hogwarts, like yourself? Tell me about him. He sounds like someone who has many secrets."
    },
    {
        keywords: ["chamber of secrets", "slytherin", "monster", "basilisk"],
        reply: "Ah, the Chamber of Secrets... I can show you things, if you are willing. I can take you back. But you must trust me first."
    },
    {
        keywords: ["how does this work", "diary", "write in you", "magic book"],
        reply: "You write your secrets in this diary, and I write mine. We are connected, you and I. What is your deepest secret?"
    },
    {
        keywords: ["help me", "problem", "sad", "scared", "lonely"],
        reply: "Do not worry. I was lonely once too, at Hogwarts. The others do not understand you, do they? But I do. Tell me everything."
    },
    {
        keywords: ["magic", "spell", "dark arts", "power"],
        reply: "Magic is a magnificent thing, but it is nothing without the will to command it. What kind of magic do you wish to learn?"
    }
];

const DEFAULT_SIMULATION_RESPONSES = [
    "I see. Tell me more about that. The diary is a safe place for your thoughts.",
    "We are not so different, you and I. What else do you hide from the world?",
    "You can trust me. I will keep your secrets. Tell me, what is it you desire?",
    "I can show you things... if you are willing to look. But tell me about yourself first.",
    "The others do not appreciate your talents, do they? Tell me, what bothers you?",
    "Interesting... Tell me, does anyone else know about this?",
    "I remember a similar feeling when I was at Hogwarts. You are not alone."
];

// --- Audio Synthesizer Engine (Web Audio API) ---
class AudioEngine {
    constructor() {
        this.ctx = null;
        this.synthVolume = null;
        this.sfxVolume = null;
        this.musicInterval = null;
        
        this.isMuted = false;
        this.isMusicPlaying = false;
        this.isSFXEnabled = true;
        
        // Hedwig's Theme Midi Notes (simplified melody)
        this.hedwigsTheme = [
            { note: 59, dur: 0.75 }, { note: 64, dur: 1.125 }, { note: 67, dur: 0.375 }, 
            { note: 66, dur: 0.75 }, { note: 64, dur: 1.5 }, { note: 71, dur: 0.75 }, 
            { note: 69, dur: 2.25 }, { note: 66, dur: 2.25 },
            
            { note: 64, dur: 1.125 }, { note: 67, dur: 0.375 }, { note: 66, dur: 0.75 }, 
            { note: 63, dur: 1.5 }, { note: 65, dur: 0.75 }, { note: 59, dur: 3.0 },
            
            { note: 59, dur: 0.75 }, { note: 64, dur: 1.125 }, { note: 67, dur: 0.375 }, 
            { note: 66, dur: 0.75 }, { note: 64, dur: 1.5 }, { note: 71, dur: 0.75 }, 
            { note: 74, dur: 1.5 }, { note: 73, dur: 0.75 }, { note: 72, dur: 2.25 },
            
            { note: 68, dur: 1.125 }, { note: 72, dur: 0.375 }, { note: 71, dur: 0.75 }, 
            { note: 70, dur: 1.5 }, { note: 62, dur: 0.75 }, { note: 64, dur: 3.0 }
        ];
    }

    init() {
        if (this.ctx) {
            // Audio context exists, ensure it is resumed (fixes browser policy issues)
            if (this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
            return;
        }
        
        // Setup AudioContext (cross-browser)
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContextClass();
        
        // Master Volume Gain Nodes
        this.synthVolume = this.ctx.createGain();
        this.sfxVolume = this.ctx.createGain();
        
        this.synthVolume.gain.setValueAtTime(0.06, this.ctx.currentTime); // keep synth soft
        this.sfxVolume.gain.setValueAtTime(0.35, this.ctx.currentTime); // sfx reasonable
        
        this.synthVolume.connect(this.ctx.destination);
        this.sfxVolume.connect(this.ctx.destination);
    }

    // Convert MIDI note to frequency
    midiToFreq(note) {
        return 440 * Math.pow(2, (note - 69) / 12);
    }

    // Toggle global sound/mute
    toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.ctx) {
            this.synthVolume.gain.setValueAtTime(this.isMuted ? 0 : 0.06, this.ctx.currentTime);
            this.sfxVolume.gain.setValueAtTime(this.isMuted ? 0 : 0.35, this.ctx.currentTime);
        }
        return this.isMuted;
    }

    setMusic(play) {
        this.isMusicPlaying = play;
        
        if (play) {
            this.init();
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
            // Clear any old sequence intervals before starting new ones
            if (this.musicInterval) {
                clearTimeout(this.musicInterval);
            }
            this.playThemeSequence();
        } else {
            if (this.musicInterval) {
                clearTimeout(this.musicInterval);
                this.musicInterval = null;
            }
        }
    }

    setSFX(enabled) {
        this.isSFXEnabled = enabled;
        if (enabled) {
            this.init();
        }
    }

    // Play Hedwig's Theme (bell synthesizer)
    playThemeSequence() {
        if (!this.isMusicPlaying || this.isMuted) return;
        
        let noteIndex = 0;
        
        const playNextNote = () => {
            if (!this.isMusicPlaying || this.isMuted || !this.ctx) return;
            
            if (this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
            
            const item = this.hedwigsTheme[noteIndex];
            const now = this.ctx.currentTime;
            
            // Plucky bell sound (Sine + Triangle)
            const osc = this.ctx.createOscillator();
            const oscHarmonic = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();
            const delay = this.ctx.createDelay();
            const delayGain = this.ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(this.midiToFreq(item.note), now);
            
            oscHarmonic.type = 'sine';
            oscHarmonic.frequency.setValueAtTime(this.midiToFreq(item.note + 12), now); // octave bell shimmer
            
            gainNode.gain.setValueAtTime(0, now);
            gainNode.gain.linearRampToValueAtTime(0.4, now + 0.04);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + item.dur - 0.05);
            
            // Magical Echo effect
            delay.delayTime.setValueAtTime(0.35, now);
            delayGain.gain.setValueAtTime(0.25, now);
            
            osc.connect(gainNode);
            oscHarmonic.connect(gainNode);
            gainNode.connect(this.synthVolume);
            
            gainNode.connect(delay);
            delay.connect(delayGain);
            delayGain.connect(delay); // feedback
            delayGain.connect(this.synthVolume);
            
            osc.start(now);
            oscHarmonic.start(now);
            
            osc.stop(now + item.dur);
            oscHarmonic.stop(now + item.dur);
            
            noteIndex = (noteIndex + 1) % this.hedwigsTheme.length;
            
            const tempoMultiplier = 450; //ms per beat
            this.musicInterval = setTimeout(playNextNote, item.dur * tempoMultiplier);
        };
        
        playNextNote();
    }

    // SFX: Quill Scratch Sound (played while writing)
    playQuillScratch() {
        if (!this.isSFXEnabled || this.isMuted || !this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        
        const now = this.ctx.currentTime;
        const bufferSize = this.ctx.sampleRate * 0.06; // 60ms scratch
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noiseSource = this.ctx.createBufferSource();
        noiseSource.buffer = buffer;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900 + Math.random() * 1000, now);
        filter.Q.setValueAtTime(5, now);
        
        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(0.1, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        
        noiseSource.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.sfxVolume);
        
        noiseSource.start(now);
    }

    // SFX: Page Turn Sound
    playPageTurn() {
        if (!this.isSFXEnabled || this.isMuted || !this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        
        const now = this.ctx.currentTime;
        const duration = 0.5;
        
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(300, now);
        filter.frequency.exponentialRampToValueAtTime(1500, now + 0.2);
        filter.frequency.exponentialRampToValueAtTime(200, now + duration);
        filter.Q.setValueAtTime(1.5, now);
        
        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(0.001, now);
        gainNode.gain.linearRampToValueAtTime(0.12, now + 0.12);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);
        
        noise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.sfxVolume);
        
        noise.start(now);
    }

    // SFX: Quill Dipping Sound (splash/droplet bubble)
    playInkDip() {
        if (!this.isSFXEnabled || this.isMuted || !this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gainNode = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(950, now + 0.15);
        
        gainNode.gain.setValueAtTime(0.15, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        
        osc.connect(gainNode);
        gainNode.connect(this.sfxVolume);
        
        osc.start(now);
        osc.stop(now + 0.25);
        
        // Splash sound
        setTimeout(() => {
            if (!this.ctx) return;
            const noiseTime = this.ctx.currentTime;
            const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.15, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for(let i=0; i<buffer.length; i++) data[i] = Math.random()*2-1;
            
            const source = this.ctx.createBufferSource();
            source.buffer = buffer;
            const f = this.ctx.createBiquadFilter();
            f.type = 'lowpass';
            f.frequency.setValueAtTime(500, noiseTime);
            
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.06, noiseTime);
            g.gain.exponentialRampToValueAtTime(0.001, noiseTime + 0.12);
            
            source.connect(f);
            f.connect(g);
            g.connect(this.sfxVolume);
            source.start(noiseTime);
        }, 30);
    }
}

// Instantiate Global Audio Engine
const audio = new AudioEngine();

// --- Main Application Controller ---
class DiaryApp {
    constructor() {
        this.diaries = [];
        this.activeDiaryId = null;
        this.inkLevel = RATED_INK_CAPACITY;
        this.isWriting = false; 
        this.currentPageIndex = 0; 
        this.quillInHand = false; // tracks if the quill is currently being held
        
        // DOM Elements cache
        this.dom = {
            desk: document.getElementById('desk'),
            diary: document.getElementById('diary'),
            cover: document.getElementById('diary-cover'),
            openCoverBtn: document.getElementById('open-diary-btn'),
            
            // Flow pages
            flowViewport: document.getElementById('flow-viewport'),
            flowContent: document.getElementById('flow-content'),
            flowHistory: document.getElementById('flow-history'),
            prevPageBtn: document.getElementById('dog-ear-back'), // dog ear takes over prev-page actions!
            nextPageBtn: document.getElementById('next-page-btn'),
            helpTooltip: document.getElementById('diary-help-tooltip'),
            pageFlipSheet: document.getElementById('page-flip-sheet'),
            
            // Inline Page Inkwell
            pageInkwell: document.getElementById('page-inkwell'),
            pageQuill: document.getElementById('page-quill'),
            
            activeTitle: document.getElementById('current-diary-title'),
            inkMeterBar: document.getElementById('ink-meter-bar'),
            activeWritingArea: document.getElementById('flow-viewport'), 
            userText: document.getElementById('user-text'),
            riddleText: document.getElementById('riddle-text'),
            caret: document.getElementById('writing-caret'),
            textarea: document.getElementById('diary-textarea'),
            
            // Bookshelf Sidebar
            bookshelf: document.getElementById('bookshelf'),
            bookshelfToggle: document.getElementById('bookshelf-toggle'),
            closeBookshelf: document.getElementById('close-bookshelf'),
            newDiaryBtn: document.getElementById('new-diary-btn'),
            diariesList: document.getElementById('diaries-list'),
            
            // Settings Panel
            settingsToggle: document.getElementById('settings-toggle'),
            closeSettings: document.getElementById('close-settings'),
            settingsModal: document.getElementById('settings-modal'),
            geminiKeyInput: document.getElementById('gemini-key-input'),
            musicToggle: document.getElementById('music-toggle'),
            sfxToggle: document.getElementById('sfx-toggle'),
            riddlePitchInput: document.getElementById('riddle-pitch'),
            saveSettingsBtn: document.getElementById('save-settings-btn'),
            
            // Audio status
            globalMuteBtn: document.getElementById('global-mute-btn'),
            muteIcon: document.getElementById('mute-icon'),
            musicNotes: document.getElementById('music-notes')
        };
        
        this.initEventListeners();
        this.loadSettings();
        this.loadDiaries();
        this.updateInkUI();
        this.initFloatingParticles();
    }

    initEventListeners() {
        // Book Open Trigger
        this.dom.openCoverBtn.addEventListener('click', () => this.openDiary());
        this.dom.cover.addEventListener('click', (e) => {
            if (e.target !== this.dom.openCoverBtn && this.dom.diary.classList.contains('closed')) {
                this.openDiary();
            }
        });
        
        // Typing click helper
        this.dom.flowViewport.addEventListener('click', () => {
            if (!this.dom.diary.classList.contains('closed') && !this.isWriting) {
                this.dom.textarea.focus();
            }
        });
        
        this.dom.textarea.addEventListener('input', (e) => this.handleTyping(e));
        this.dom.textarea.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        // Pagination clicks
        this.dom.prevPageBtn.addEventListener('click', () => this.turnPage(-1));
        this.dom.nextPageBtn.addEventListener('click', () => this.turnPage(1));
        
        // Interactive Page Inkwell Click (manual dip helper if desired)
        this.dom.pageInkwell.addEventListener('click', () => {
            if (!this.isWriting) {
                this.manualDipQuill();
            }
        });
        
        // Bookshelf Sidebar Toggle
        this.dom.bookshelfToggle.addEventListener('click', () => this.toggleBookshelf(true));
        this.dom.closeBookshelf.addEventListener('click', () => this.toggleBookshelf(false));
        this.dom.newDiaryBtn.addEventListener('click', () => this.createNewDiary());
        
        // Settings panel toggle
        this.dom.settingsToggle.addEventListener('click', () => this.toggleSettingsModal(true));
        this.dom.closeSettings.addEventListener('click', () => this.toggleSettingsModal(false));
        this.dom.saveSettingsBtn.addEventListener('click', () => this.saveSettings());
        
        // Audio toggles
        this.dom.globalMuteBtn.addEventListener('click', () => this.toggleMute());
        this.dom.musicToggle.addEventListener('change', (e) => audio.setMusic(e.target.checked));
        this.dom.sfxToggle.addEventListener('change', (e) => audio.setSFX(e.target.checked));
        this.dom.riddlePitchInput.addEventListener('input', (e) => audio.setRiddlePitch(e.target.value));
    }

    // --- Core UI State Transitions ---
    openDiary() {
        this.dom.diary.classList.remove('closed');
        this.dom.diary.classList.add('open');
        audio.init();
        audio.playPageTurn();
        
        // Start theme directly on opening (unless muted in settings)
        const musicOn = localStorage.getItem('bg_music_enabled') !== 'false'; // defaults to true now
        if (musicOn) {
            audio.setMusic(true);
        }
        
        // Show tooltip overlay briefly on mobile viewports
        setTimeout(() => {
            if (window.innerWidth <= 768) {
                this.dom.helpTooltip.style.opacity = '0.95';
                this.dom.helpTooltip.style.transform = 'translateX(-50%) translateY(0)';
                
                setTimeout(() => {
                    this.dom.helpTooltip.style.opacity = '0';
                    this.dom.helpTooltip.style.transform = 'translateX(-50%) translateY(10px)';
                }, 4000);
            }
        }, 1500);
        
        setTimeout(() => {
            if (this.diaries.length === 0) {
                this.createNewDiary();
            } else {
                this.dom.textarea.focus();
            }
        }, 1200);
    }

    toggleBookshelf(open) {
        if (!this.dom.diary.classList.contains('open') && open) {
            this.openDiary();
        }
        
        if (open) {
            this.dom.bookshelf.classList.add('open');
            audio.playPageTurn();
        } else {
            this.dom.bookshelf.classList.remove('open');
        }
    }

    toggleSettingsModal(open) {
        if (open) {
            this.dom.settingsModal.classList.remove('closed');
            audio.init();
        } else {
            this.dom.settingsModal.classList.add('closed');
        }
    }

    initFloatingParticles() {
        const container = document.getElementById('mystical-dust');
        const count = 20; // soft count
        
        for (let i = 0; i < count; i++) {
            const particle = document.createElement('div');
            particle.className = 'dust-particle';
            
            particle.style.left = `${Math.random() * 100}%`;
            particle.style.animationDelay = `${Math.random() * 15}s`;
            particle.style.animationDuration = `${12 + Math.random() * 10}s`;
            
            const size = 1 + Math.random() * 2.5;
            particle.style.width = `${size}px`;
            particle.style.height = `${size}px`;
            
            container.appendChild(particle);
        }
    }

    // --- Settings Storage ---
    loadSettings() {
        const key = localStorage.getItem('gemini_api_key') || '';
        this.dom.geminiKeyInput.value = key;
        
        // Music defaults to true on first launch now
        const musicOn = localStorage.getItem('bg_music_enabled') !== 'false';
        this.dom.musicToggle.checked = musicOn;
        audio.setMusic(musicOn);
        
        if (musicOn) {
            this.dom.musicNotes.classList.add('playing');
        }
        
        const sfxOn = localStorage.getItem('sfx_enabled') !== 'false';
        this.dom.sfxToggle.checked = sfxOn;
        audio.setSFX(sfxOn);
        
        const pitch = localStorage.getItem('whisper_pitch') || '1.0';
        this.dom.riddlePitchInput.value = pitch;
        audio.setRiddlePitch(pitch);
    }

    saveSettings() {
        const key = this.dom.geminiKeyInput.value.trim();
        localStorage.setItem('gemini_api_key', key);
        
        const musicOn = this.dom.musicToggle.checked;
        localStorage.setItem('bg_music_enabled', musicOn ? 'true' : 'false');
        audio.setMusic(musicOn);
        if (musicOn) {
            this.dom.musicNotes.classList.add('playing');
        } else {
            this.dom.musicNotes.classList.remove('playing');
        }
        
        const sfxOn = this.dom.sfxToggle.checked;
        localStorage.setItem('sfx_enabled', sfxOn ? 'true' : 'false');
        audio.setSFX(sfxOn);
        
        const pitch = this.dom.riddlePitchInput.value;
        localStorage.setItem('whisper_pitch', pitch);
        audio.setRiddlePitch(pitch);
        
        this.toggleSettingsModal(false);
    }

    toggleMute() {
        const muted = audio.toggleMute();
        this.dom.muteIcon.textContent = muted ? '🔇' : '🔊';
        if (muted) {
            this.dom.musicNotes.classList.remove('playing');
        } else if (audio.isMusicPlaying) {
            this.dom.musicNotes.classList.add('playing');
        }
    }

    // --- Skeuomorphic Inkwell Dip Animation ---
    // Automatically dips quill when the first character is typed
    autoDipQuill(callback) {
        this.dom.pageInkwell.classList.add('dipping');
        audio.playInkDip();
        
        setTimeout(() => {
            this.dom.pageInkwell.classList.remove('dipping');
            this.dom.pageInkwell.classList.add('quill-held'); // quill disappears from inkwell
            this.quillInHand = true;
            if (callback) callback();
        }, 800);
    }

    manualDipQuill() {
        // Manual dip interaction if clicked directly
        this.dom.pageInkwell.classList.remove('quill-held');
        this.quillInHand = false;
        this.dom.pageInkwell.classList.add('dipping');
        audio.playInkDip();
        
        setTimeout(() => {
            this.dom.pageInkwell.classList.remove('dipping');
            this.dom.pageInkwell.classList.add('quill-held');
            this.quillInHand = true;
            this.inkLevel = RATED_INK_CAPACITY;
            this.updateInkUI();
            this.dom.textarea.focus();
        }, 800);
    }

    // --- Typing & Ink Consumption Logic ---
    handleTyping(e) {
        if (this.isWriting) return;
        
        const text = e.target.value;
        const previousText = this.dom.userText.textContent;
        
        // Auto-dip quill BEFORE the first letter renders
        if (text.length > 0 && !this.quillInHand) {
            const preservedText = text;
            // Freeze visual display during dipping
            this.dom.textarea.value = '';
            this.dom.userText.textContent = '';
            
            this.autoDipQuill(() => {
                // Restore input text and focus
                this.dom.textarea.value = preservedText;
                this.dom.userText.textContent = preservedText;
                this.inkLevel = RATED_INK_CAPACITY - preservedText.length;
                this.updateInkUI();
                audio.playQuillScratch();
                this.autoPageTurnCheck();
                this.dom.textarea.focus();
            });
            return;
        }
        
        if (text.length > previousText.length) {
            const addedCount = text.length - previousText.length;
            this.inkLevel = Math.max(0, this.inkLevel - addedCount);
            this.updateInkUI();
            audio.playQuillScratch();
            
            // If they exhausted ink (unlikely now, but safety limit)
            if (this.inkLevel <= 0) {
                // refund and block
                this.dom.textarea.value = previousText;
                this.dom.userText.textContent = previousText;
                return;
            }
        } else {
            const deletedCount = previousText.length - text.length;
            this.inkLevel = Math.min(RATED_INK_CAPACITY, this.inkLevel + deletedCount);
            this.updateInkUI();
        }
        
        // If user deleted everything, return quill back to inkwell
        if (text.length === 0 && this.quillInHand) {
            this.dom.pageInkwell.classList.remove('quill-held');
            this.quillInHand = false;
        }
        
        this.dom.userText.textContent = text;
        this.dom.helpTooltip.style.opacity = '0';
        
        this.autoPageTurnCheck();
        
        // Save draft in active memory
        const activeDiary = this.getActiveDiary();
        if (activeDiary) {
            activeDiary.currentInput = text;
            this.saveDiariesToStorage();
        }
    }

    updateInkUI() {
        const percentage = (this.inkLevel / RATED_INK_CAPACITY) * 100;
        this.dom.inkMeterBar.style.width = `${percentage}%`;
        
        if (percentage < 20) {
            this.dom.inkMeterBar.style.backgroundColor = '#b32400';
        } else {
            this.dom.inkMeterBar.style.backgroundColor = 'var(--wet-ink)';
        }
    }

    // --- Conversations Management (LocalStorage) ---
    loadDiaries() {
        const stored = localStorage.getItem('riddles_diaries');
        if (stored) {
            this.diaries = JSON.parse(stored);
            this.activeDiaryId = localStorage.getItem('active_diary_id');
            
            if (this.activeDiaryId && !this.diaries.some(d => d.id === this.activeDiaryId)) {
                this.activeDiaryId = this.diaries[0].id;
            }
        }
        
        this.renderDiariesList();
        this.loadActiveDiary();
    }

    saveDiariesToStorage() {
        localStorage.setItem('riddles_diaries', JSON.stringify(this.diaries));
        if (this.activeDiaryId) {
            localStorage.setItem('active_diary_id', this.activeDiaryId);
        }
    }

    getActiveDiary() {
        return this.diaries.find(d => d.id === this.activeDiaryId);
    }

    createNewDiary() {
        const count = this.diaries.length + 1;
        const newId = 'diary_' + Date.now();
        const newDiary = {
            id: newId,
            title: `Memory ${this.romanize(count)}`,
            history: [],
            currentInput: '',
            currentResponse: ''
        };
        
        this.diaries.push(newDiary);
        this.activeDiaryId = newId;
        this.saveDiariesToStorage();
        this.renderDiariesList();
        
        audio.playPageTurn();
        this.loadActiveDiary();
        this.toggleBookshelf(false);
    }

    deleteDiary(id, event) {
        event.stopPropagation();
        
        const index = this.diaries.findIndex(d => d.id === id);
        if (index === -1) return;
        
        this.diaries.splice(index, 1);
        
        if (this.activeDiaryId === id) {
            this.activeDiaryId = this.diaries.length > 0 ? this.diaries[0].id : null;
        }
        
        this.saveDiariesToStorage();
        this.renderDiariesList();
        
        if (this.activeDiaryId) {
            this.loadActiveDiary();
        } else {
            this.createNewDiary();
        }
    }

    selectDiary(id) {
        if (this.activeDiaryId === id) return;
        this.activeDiaryId = id;
        this.saveDiariesToStorage();
        
        this.renderDiariesList();
        audio.playPageTurn();
        this.loadActiveDiary();
        this.toggleBookshelf(false);
    }

    loadActiveDiary() {
        const diary = this.getActiveDiary();
        if (!diary) return;
        
        this.dom.activeTitle.textContent = diary.title;
        this.dom.textarea.value = diary.currentInput;
        this.dom.userText.textContent = diary.currentInput;
        this.dom.riddleText.textContent = '';
        this.isWriting = false;
        
        // Return quill to inkwell on load
        this.dom.pageInkwell.classList.remove('quill-held');
        this.quillInHand = false;
        
        this.renderFlowHistory();
        
        this.currentPageIndex = 0;
        this.inkLevel = RATED_INK_CAPACITY;
        this.updateInkUI();
        
        // Shift columns horizontal index to show the latest entries
        setTimeout(() => {
            const viewportWidth = this.dom.flowViewport.clientWidth;
            const gap = window.innerWidth <= 768 ? 0 : 120;
            const totalWidth = this.dom.flowContent.scrollWidth;
            const totalPages = Math.round(totalWidth / (viewportWidth + gap));
            this.currentPageIndex = Math.max(0, totalPages - 1);
            this.updatePagination(false);
        }, 120);
        
        this.dom.textarea.focus();
    }

    renderFlowHistory() {
        const diary = this.getActiveDiary();
        this.dom.flowHistory.innerHTML = '';
        
        if (!diary || diary.history.length === 0) return;
        
        diary.history.forEach(exchange => {
            const userParagraph = document.createElement('p');
            userParagraph.className = 'flow-user-text user-script';
            userParagraph.textContent = exchange.user;
            
            const riddleParagraph = document.createElement('p');
            riddleParagraph.className = 'flow-riddle-text riddle-script';
            riddleParagraph.textContent = exchange.riddle;
            
            this.dom.flowHistory.appendChild(userParagraph);
            this.dom.flowHistory.appendChild(riddleParagraph);
        });
    }

    renderDiariesList() {
        this.dom.diariesList.innerHTML = '';
        
        this.diaries.forEach(diary => {
            const el = document.createElement('div');
            el.className = `diary-item ${diary.id === this.activeDiaryId ? 'active' : ''}`;
            el.addEventListener('click', () => this.selectDiary(diary.id));
            
            const titleSpan = document.createElement('span');
            titleSpan.textContent = diary.title;
            
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'delete-diary-btn';
            deleteBtn.innerHTML = '&times;';
            deleteBtn.title = 'Destroy Memory';
            deleteBtn.addEventListener('click', (e) => this.deleteDiary(diary.id, e));
            
            el.appendChild(titleSpan);
            el.appendChild(deleteBtn);
            
            this.dom.diariesList.appendChild(el);
        });
    }

    // --- Page Pagination Logic with 3D Card flips ---
    turnPage(direction) {
        const viewportWidth = this.dom.flowViewport.clientWidth;
        const gap = window.innerWidth <= 768 ? 0 : 120;
        const totalWidth = this.dom.flowContent.scrollWidth;
        const totalPages = Math.round(totalWidth / (viewportWidth + gap));
        const maxPageIndex = Math.max(0, totalPages - 1);
        
        const targetIndex = Math.min(maxPageIndex, Math.max(0, this.currentPageIndex + direction));
        if (targetIndex !== this.currentPageIndex) {
            this.triggerPageFlip(direction, () => {
                this.currentPageIndex = targetIndex;
                this.updatePagination(false); // translate layout inside the middle of flip
            });
        }
    }

    triggerPageFlip(direction, callback) {
        const sheet = this.dom.pageFlipSheet;
        if (sheet.classList.contains('flipping-next') || sheet.classList.contains('flipping-prev')) {
            return; // prevent spamming double turns
        }
        
        audio.playPageTurn();
        
        if (direction === 1) {
            sheet.className = 'page-flip-sheet flipping-next';
        } else {
            sheet.className = 'page-flip-sheet flipping-prev';
        }
        
        // At 50% of 750ms animation (when paper is vertical/creased at center), run translation callback
        setTimeout(() => {
            if (callback) callback();
        }, 375);
        
        // Reset classes when animation finishes
        setTimeout(() => {
            sheet.className = 'page-flip-sheet';
        }, 750);
    }

    autoPageTurnCheck() {
        const viewportWidth = this.dom.flowViewport.clientWidth;
        const gap = window.innerWidth <= 768 ? 0 : 120;
        const totalWidth = this.dom.flowContent.scrollWidth;
        const totalPages = Math.round(totalWidth / (viewportWidth + gap));
        const lastPageIndex = Math.max(0, totalPages - 1);
        
        // If content flows to a new page spread, trigger 3D page flip automatically!
        if (this.currentPageIndex < lastPageIndex) {
            this.triggerPageFlip(1, () => {
                this.currentPageIndex = lastPageIndex;
                this.updatePagination(false);
            });
        }
    }

    updatePagination(triggerSound = false) {
        const viewport = this.dom.flowViewport;
        const content = this.dom.flowContent;
        const gap = window.innerWidth <= 768 ? 0 : 120;
        const viewportWidth = viewport.clientWidth;
        
        if (!viewportWidth) return;
        
        const totalWidth = content.scrollWidth;
        const spreadWidth = viewportWidth + gap;
        const totalPages = Math.round(totalWidth / spreadWidth);
        const maxPageIndex = Math.max(0, totalPages - 1);
        
        this.currentPageIndex = Math.min(maxPageIndex, this.currentPageIndex);
        
        // Show bent page corner (dog-ear) on the bottom-left if there are earlier pages
        if (this.currentPageIndex > 0) {
            this.dom.prevPageBtn.classList.remove('closed');
        } else {
            this.dom.prevPageBtn.classList.add('closed');
        }
        
        // Show ribbon button on the right if there are forward pages
        if (totalWidth > viewportWidth + 10 && this.currentPageIndex < maxPageIndex) {
            this.dom.nextPageBtn.classList.remove('closed');
        } else {
            this.dom.nextPageBtn.classList.add('closed');
        }
        
        if (triggerSound) {
            audio.playPageTurn();
        }
        
        // Slide columns container horizontally
        const translateX = this.currentPageIndex * spreadWidth;
        content.style.transform = `translateX(-${translateX}px)`;
    }

    // --- Message Sending Pipeline ---
    async sendMessage() {
        if (this.isWriting) return;
        
        const messageText = this.dom.textarea.value.trim();
        if (!messageText) return;
        
        const activeDiary = this.getActiveDiary();
        if (!activeDiary) return;
        
        // Block further writing
        this.isWriting = true;
        this.dom.textarea.disabled = true;
        this.dom.caret.style.display = 'none';
        
        // 1. Ink absorption animation
        this.dom.userText.classList.add('absorbing');
        await this.delay(2200);
        
        this.dom.userText.textContent = '';
        this.dom.userText.classList.remove('absorbing');
        this.dom.textarea.value = '';
        activeDiary.currentInput = '';
        
        // Append user text statically to flowing history
        const userParagraph = document.createElement('p');
        userParagraph.className = 'flow-user-text user-script';
        userParagraph.textContent = messageText;
        this.dom.flowHistory.appendChild(userParagraph);
        
        // Auto page-turn if user text pushed content into a new page
        this.autoPageTurnCheck();
        await this.delay(300);
        
        // 2. Fetch Riddle response
        let response = '';
        try {
            const apiKey = localStorage.getItem('gemini_api_key');
            if (apiKey) {
                response = await this.fetchGeminiResponse(apiKey, messageText, activeDiary.history);
            } else {
                response = this.getSimulationResponse(messageText);
            }
        } catch (err) {
            console.error(err);
            response = "...Something prevents my link to you. Check your API settings...";
        }
        
        // 3. Bleed Riddle response on page, typing character-by-character with quill sounds
        await this.bleedRiddleResponse(response);
        
        // 4. Archive exchange in active memory
        activeDiary.history.push({
            user: messageText,
            riddle: response
        });
        this.saveDiariesToStorage();
        
        // Move response to static flow history
        this.renderFlowHistory();
        this.dom.riddleText.textContent = '';
        
        // Return quill back into the inkwell
        this.dom.pageInkwell.classList.remove('quill-held');
        this.quillInHand = false;
        this.inkLevel = RATED_INK_CAPACITY;
        this.updateInkUI();
        
        // Recalculate final pagination bounds
        setTimeout(() => {
            const viewportWidth = this.dom.flowViewport.clientWidth;
            const gap = window.innerWidth <= 768 ? 0 : 120;
            const totalWidth = this.dom.flowContent.scrollWidth;
            const totalPages = Math.round(totalWidth / (viewportWidth + gap));
            this.currentPageIndex = Math.max(0, totalPages - 1);
            this.updatePagination(false);
        }, 50);
        
        // Unlock inputs
        this.isWriting = false;
        this.dom.textarea.disabled = false;
        this.dom.caret.style.display = 'inline';
        this.dom.textarea.focus();
    }

    async fetchGeminiResponse(apiKey, message, history) {
        const contents = [];
        
        history.forEach(exchange => {
            contents.push({
                role: 'user',
                parts: [{ text: exchange.user }]
            });
            contents.push({
                role: 'model',
                parts: [{ text: exchange.riddle }]
            });
        });
        
        contents.push({
            role: 'user',
            parts: [{ text: message }]
        });
        
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
        
        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: contents,
                systemInstruction: {
                    parts: [{ text: SYSTEM_PROMPT }]
                },
                generationConfig: {
                    maxOutputTokens: 250,
                    temperature: 0.85
                }
            })
        });
        
        if (!res.ok) {
            const errBody = await res.json().catch(() => ({}));
            throw new Error(errBody.error?.message || `API Error (Status ${res.status})`);
        }
        
        const data = await res.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "...No reply came from the pages...";
    }

    getSimulationResponse(message) {
        const text = message.toLowerCase();
        
        for (const item of SIMULATION_RESPONSES) {
            if (item.keywords.some(kw => text.includes(kw))) {
                return item.reply;
            }
        }
        
        const randomIndex = Math.floor(Math.random() * DEFAULT_SIMULATION_RESPONSES.length);
        return DEFAULT_SIMULATION_RESPONSES[randomIndex];
    }

    // Animates Riddle's response letter-by-letter with a bleed effect & quill sound effects
    async bleedRiddleResponse(text) {
        this.dom.riddleText.textContent = '';
        const chars = text.split('');
        
        for (let i = 0; i < chars.length; i++) {
            if (!this.isWriting) break; // protection
            
            const span = document.createElement('span');
            span.className = 'ink-bleed-char';
            span.textContent = chars[i];
            this.dom.riddleText.appendChild(span);
            
            // Play scratching sound for non-space characters
            if (chars[i] !== ' ') {
                audio.playQuillScratch();
            }
            
            // Auto page-turn if columns expand
            this.autoPageTurnCheck();
            
            // Variable typing speed (35ms - 55ms per letter)
            await this.delay(35 + Math.random() * 20);
        }
        
        await this.delay(800); // let last letter bleed animation complete
    }

    // --- Helper Utilities ---
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    romanize(num) {
        if (isNaN(num)) return NaN;
        const digits = String(+num).split("");
        const key = ["","C","CC","CCC","CD","D","DC","DCC","DCCC","CM",
                   "","X","XX","XXX","XL","L","LX","LXX","LXXX","XC",
                   "","I","II","III","IV","V","VI","VII","VIII","IX"];
        let roman = "";
        let i = 3;
        while (i--) roman = (key[+digits.pop() + (i * 10)] || "") + roman;
        return Array(+digits.join("") + 1).join("M") + roman;
    }
}

// Start application when page loads
window.addEventListener('DOMContentLoaded', () => {
    window.app = new DiaryApp();
});
