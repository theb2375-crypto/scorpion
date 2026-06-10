const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// Set canvas to full window size
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// Update canvas size on window resize
window.addEventListener("resize", () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});

// Track mouse position
const mouse = {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2
};

window.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
});

// Segment class for Inverse Kinematics (Body and Tail)
class SpineSegment {
    constructor(x, y, length) {
        this.x = x;
        this.y = y;
        this.length = length;
        this.angle = 0;
    }

    // Follow a specific point (used for the head/lead segment)
    moveToward(targetX, targetY) {
        const dx = targetX - this.x;
        const dy = targetY - this.y;
        this.angle = Math.atan2(dy, dx);
        
        // Prevent the head from completely snapping onto the cursor instantly for smoother movement
        this.x += (targetX - Math.cos(this.angle) * this.length - this.x) * 0.1;
        this.y += (targetY - Math.sin(this.angle) * this.length - this.y) * 0.1;
    }

    // Follow a parent segment
    follow(parent) {
        const dx = parent.x - this.x;
        const dy = parent.y - this.y;
        this.angle = Math.atan2(dy, dx);

        this.x = parent.x - Math.cos(this.angle) * this.length;
        this.y = parent.y - Math.sin(this.angle) * this.length;
    }

    getEndpoint() {
        return {
            x: this.x + Math.cos(this.angle) * this.length,
            y: this.y + Math.sin(this.angle) * this.length
        };
    }
}

// Procedural leg system attached to spine segments
class LimbSystem {
    constructor(attachmentSegment, side, legLength, index) {
        this.attachment = attachmentSegment; // The spine segment this leg is attached to
        this.side = side; // -1 for left side, 1 for right side
        this.length = legLength;
        this.index = index;
        
        // Target positioning for step cycle
        this.currentTipX = this.attachment.x;
        this.currentTipY = this.attachment.y;
        this.stepCycle = Math.random() * Math.PI * 2;
    }

    update() {
        // Simple procedural walking animation based on time and index offset
        this.stepCycle += 0.15;
        
        // Calculate ideal structural rest angle for legs vs pincers
        let angleOffset = (this.index < 2) ? 0.6 * this.side : (1.8 + (this.index * 0.15)) * this.side;
        let baseAngle = this.attachment.angle + angleOffset;
        
        // Calculate where the leg ideally wants to plant itself
        let extendDist = this.length * (this.index < 2 ? 1.4 : 1.1);
        let targetX = this.attachment.x + Math.cos(baseAngle) * extendDist;
        let targetY = this.attachment.y + Math.sin(baseAngle) * extendDist;

        // Add an organic swaying/stepping motion to the tip positions
        let stepSway = Math.sin(this.stepCycle) * 8;
        this.currentTipX += (targetX + Math.cos(this.attachment.angle) * stepSway - this.currentTipX) * 0.3;
        this.currentTipY += (targetY + Math.sin(this.attachment.angle) * stepSway - this.currentTipY) * 0.3;
    }

    draw(context) {
        context.beginPath();
        context.strokeStyle = "rgba(220, 220, 225, 0.85)";
        context.lineJoin = "round";
        context.lineCap = "round";

        // Joint computation for bent limbs (IK-lite)
        let midX = (this.attachment.x + this.currentTipX) / 2 + Math.cos(this.attachment.angle + (Math.PI/3 * this.side)) * (this.length * 0.3);
        let midY = (this.attachment.y + this.currentTipY) / 2 + Math.sin(this.attachment.angle + (Math.PI/3 * this.side)) * (this.length * 0.3);

        if (this.index < 2) {
            // It's a Pincer (Pedipalp): Draw thicker segments and claws
            context.lineWidth = 5;
            context.moveTo(this.attachment.x, this.attachment.y);
            context.lineTo(midX, midY);
            context.lineTo(this.currentTipX, this.currentTipY);
            context.stroke();

            // Pincer Bulb
            context.beginPath();
            context.fillStyle = "#e0e0e0";
            context.arc(this.currentTipX, this.currentTipY, 6, 0, Math.PI * 2);
            context.fill();
            
            // Pincer Claw Tips
            context.beginPath();
            context.strokeStyle = "#ffffff";
            context.lineWidth = 2;
            context.arc(this.currentTipX, this.currentTipY, 5, this.attachment.angle - 0.5, this.attachment.angle + 0.5);
            context.stroke();
        } else {
            // It's a standard walking leg
            context.lineWidth = 2.5;
            context.moveTo(this.attachment.x, this.attachment.y);
            context.lineTo(midX, midY);
            context.lineTo(this.currentTipX, this.currentTipY);
            context.stroke();
        }
    }
}

// Master Scorpion Creature Controller
class Scorpion {
    constructor() {
        this.bodySegments = [];
        this.legs = [];
        
        const totalSegments = 24; // Head + Main carapace + Tail elements
        const segmentLength = 12;

        // 1. Generate the Spine Chain
        for (let i = 0; i < totalSegments; i++) {
            this.bodySegments.push(new SpineSegment(mouse.x, mouse.y, segmentLength));
        }
        
        // 2. Attach front claws (Pedipalps) to the head area (segment 0)
        this.legs.push(new LimbSystem(this.bodySegments[0], -1, 45, 0)); // Left Pincer
        this.legs.push(new LimbSystem(this.bodySegments[0], 1, 45, 1));  // Right Pincer

        // 3. Attach 8 walking legs to middle segments (segments 2 through 5)
        let legCount = 2;
        for (let i = 0; i < 4; i++) {
            let attachmentSegment = this.bodySegments[i + 2];
            this.legs.push(new LimbSystem(attachmentSegment, -1, 40, legCount++)); // Left Legs
            this.legs.push(new LimbSystem(attachmentSegment, 1, 40, legCount++));  // Right Legs
        }
    }

    update() {
        // Guide head toward mouse pointer smoothly
        this.bodySegments[0].moveToward(mouse.x, mouse.y);
        
        // Inherit kinematics down the spine/tail chain
        for (let i = 1; i < this.bodySegments.length; i++) {
            this.bodySegments[i].follow(this.bodySegments[i - 1]);
        }
        
        // Run physics calculations for all attached limbs
        for (let leg of this.legs) {
            leg.update();
        }
    }

    draw(context) {
        // 1. Draw Legs first so they sit behind the body layers visually
        for (let leg of this.legs) {
            leg.draw(context);
        }

        // 2. Render Spine & Tail chain with tapering widths
        for (let i = 0; i < this.bodySegments.length; i++) {
            let seg = this.bodySegments[i];
            context.beginPath();
            
            // Render styling: Head is large, mid body is thick, tail tapers down
            if (i === 0) {
                context.fillStyle = "#ffffff";
                context.arc(seg.x, seg.y, 9, 0, Math.PI * 2);
                context.fill();
            } else if (i < 7) {
                // Main Carapace segment shell links
                context.strokeStyle = "#d1d1d1";
                context.lineWidth = 14 - i; 
                let end = seg.getEndpoint();
                context.moveTo(seg.x, seg.y);
                context.lineTo(end.x, end.y);
                context.stroke();
            } else {
                // Tail segments
                context.strokeStyle = "#aaaaaa";
                context.lineWidth = Math.max(3, 7 - (i * 0.15));
                let end = seg.getEndpoint();
                context.moveTo(seg.x, seg.y);
                context.lineTo(end.x, end.y);
                context.stroke();
            }

            // 3. Render Stinger at the very final segment element
            if (i === this.bodySegments.length - 1) {
                let end = seg.getEndpoint();
                context.beginPath();
                context.fillStyle = "#ff3333"; // Crimson highlight bulb for danger
                context.arc(end.x, end.y, 4, 0, Math.PI * 2);
                context.fill();
                
                // Curved barb
                context.beginPath();
                context.strokeStyle = "#ff3333";
                context.lineWidth = 2;
                context.arc(end.x, end.y, 5, seg.angle, seg.angle + Math.PI / 2);
                context.stroke();
            }
        }
    }
}

// Initialization and animation engine loop
const scorpionCursor = new Scorpion();

function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    scorpionCursor.update();
    scorpionCursor.draw(ctx);

    requestAnimationFrame(animate);
}

// Start
animate();