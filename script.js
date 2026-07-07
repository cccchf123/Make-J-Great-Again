document.addEventListener('DOMContentLoaded', () => {
    // --- State ---
    let frequency = "61172";
    let inputBuffer = "";
    let isTx = false;

    // Knob states (indexes) & Angles (Matching CSS --r variables)
    let modeState = 0; // 0: 고정, 1: 도약, 2: 호출
    const modeAngles = [-60, 0, 60];

    let funcState = 0; // 0: 정상, 1: 신호, 2: 입력, 3: 중계, 4: 원격, 5: 제거
    const funcAngles = [-90, -54, -18, 18, 54, 90];

    let chanState = 0; // 0: 수동, 1~5
    const chanAngles = [-90, -54, -18, 18, 54, 90];

    let volState = 2; // 0: off/low, 1: mid, 2: high/속삭임
    const volAngles = [-60, 0, 60];
    
    // Antenna State
    let antState = 0; // 0: None, 1: Short, 2: Long

    // --- DOM Elements ---
    const freqDisplay = document.getElementById('freq-text');
    const indRxEl = document.getElementById('ind-rx');
    const indTxEl = document.getElementById('ind-tx');
    const pttButton = document.getElementById('ptt-button');
    const keyBtns = document.querySelectorAll('.key-btn');
    
    const modeKnob = document.getElementById('mode-knob');
    const funcKnob = document.getElementById('func-knob');
    const chanKnob = document.getElementById('chan-knob');
    const volKnob = document.getElementById('vol-knob');
    
    const antConnector = document.getElementById('ant-connector');
    const antRod = document.getElementById('ant-rod');

    // --- Audio System ---
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    let audioCtx;

    function initAudio() {
        if (!audioCtx) audioCtx = new AudioContext();
    }

    function playClickSound() {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.type = 'square';
        osc.frequency.setValueAtTime(600, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.03);
        
        gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.03);
        
        osc.start();
        osc.stop(audioCtx.currentTime + 0.03);
    }
    
    function playAntennaSound() {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        osc.frequency.linearRampToValueAtTime(1200, audioCtx.currentTime + 0.1);
        
        gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
    }

    function playPTTSound(isPress) {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1000, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + (isPress ? 0.1 : 0.05));
        
        osc.start();
        osc.stop(audioCtx.currentTime + (isPress ? 0.1 : 0.05));
    }

    let noiseNode, noiseGain;
    function toggleStaticNoise(play) {
        if (!audioCtx) return;
        if (play && volState > 0) {
            if(!noiseNode) {
                const bufferSize = audioCtx.sampleRate * 2;
                const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
                const data = buffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
                
                noiseNode = audioCtx.createBufferSource();
                noiseNode.buffer = buffer;
                noiseNode.loop = true;
                
                noiseGain = audioCtx.createGain();
                // Volume depends on volState
                noiseGain.gain.value = volState === 2 ? 0.05 : 0.01; 
                
                const filter = audioCtx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.value = 800;
                filter.Q.value = 1;

                noiseNode.connect(filter);
                filter.connect(noiseGain);
                noiseGain.connect(audioCtx.destination);
                noiseNode.start();
            }
        } else {
            if (noiseNode) {
                noiseNode.stop();
                noiseNode.disconnect();
                noiseNode = null;
            }
        }
    }

    // --- Update Display ---
    function updateDisplay() {
        let displayStr = inputBuffer;
        if (inputBuffer.length === 0) displayStr = frequency;
        
        freqDisplay.textContent = displayStr.padEnd(5, '_');

        if (isTx) {
            indRxEl.classList.remove('active');
            indTxEl.classList.add('active');
        } else {
            indRxEl.classList.add('active');
            indTxEl.classList.remove('active');
        }
    }

    // --- Event Listeners ---
    
    // Antenna
    antConnector.addEventListener('click', () => {
        initAudio();
        antState = (antState + 1) % 3;
        
        antRod.className = 'ant-rod'; // Reset classes
        if (antState === 1) {
            antRod.classList.add('short');
        } else if (antState === 2) {
            antRod.classList.add('long');
        }
        playAntennaSound();
    });

    // Knobs
    function updateKnob(knobEl, angles, state) {
        const indicator = knobEl.querySelector('.knob-indicator');
        knobEl.style.transform = `rotate(${angles[state]}deg)`;
        playClickSound();
    }

    modeKnob.addEventListener('click', () => {
        initAudio();
        modeState = (modeState + 1) % modeAngles.length;
        updateKnob(modeKnob, modeAngles, modeState);
    });

    funcKnob.addEventListener('click', () => {
        initAudio();
        funcState = (funcState + 1) % funcAngles.length;
        updateKnob(funcKnob, funcAngles, funcState);
    });

    chanKnob.addEventListener('click', () => {
        initAudio();
        chanState = (chanState + 1) % chanAngles.length;
        updateKnob(chanKnob, chanAngles, chanState);
    });

    volKnob.addEventListener('click', () => {
        initAudio();
        volState = (volState + 1) % volAngles.length;
        updateKnob(volKnob, volAngles, volState);
        // Restart noise with new volume if active
        if(!isTx) {
            toggleStaticNoise(false);
            toggleStaticNoise(true);
        }
    });

    // Keypad
    keyBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            initAudio();
            playClickSound();
            
            // Get data-key, handle nested span clicks by looking at target or target.parentElement
            let target = e.target;
            while(target && !target.dataset.key) {
                target = target.parentElement;
            }
            if(!target) return;
            
            const key = target.dataset.key;
            
            if (key === 'clr') {
                inputBuffer = "";
            } else if (key === 'ent') {
                if (inputBuffer.length > 0) {
                    frequency = inputBuffer.padEnd(5, '0');
                    inputBuffer = "";
                }
            } else if (key.match(/[0-9]/)) {
                if (inputBuffer.length < 5) {
                    inputBuffer += key;
                }
            }
            updateDisplay();
        });
    });

    // PTT
    pttButton.addEventListener('mousedown', () => {
        initAudio();
        isTx = true;
        pttButton.classList.add('active');
        playPTTSound(true);
        toggleStaticNoise(false);
        updateDisplay();
    });

    window.addEventListener('mouseup', () => {
        if (isTx) {
            isTx = false;
            pttButton.classList.remove('active');
            playPTTSound(false);
            toggleStaticNoise(true);
            updateDisplay();
        }
    });

    // --- Init ---
    // Set initial angles
    modeKnob.style.transform = `rotate(${modeAngles[0]}deg)`;
    funcKnob.style.transform = `rotate(${funcAngles[0]}deg)`;
    chanKnob.style.transform = `rotate(${chanAngles[0]}deg)`;
    volKnob.style.transform = `rotate(${volAngles[2]}deg)`;
    
    updateDisplay();
});
