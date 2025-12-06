# Bottles

[![Build Status](https://travis-ci.org/joeandaverde/bottles.png?branch=master)](https://travis-ci.org/joeandaverde/bottles)

A bot battle arena game where you write AI code to control robots fighting in a 2D arena. Think Robocode meets modern web technology!

## 🎮 What is Bottles?

Bottles is a programming game where players write JavaScript functions that control robots (bots) in a virtual arena. Bots can move, rotate, scan for enemies with radar, and fire projectiles at each other. The last bot standing wins!

## ✨ Features

### Core Gameplay
- **Real-time 2D arena battles** with WebGL rendering (PIXI.js)
- **Bot programming in JavaScript** with live code editing (CodeMirror)
- **Physics simulation** including movement, rotation, and projectile dynamics
- **Energy management** - firing weapons consumes energy that regenerates over time
- **Health system** - bots can take damage and be eliminated
- **Radar system** - 20-degree vision cone to detect enemies
- **Computer opponents** - 4 pre-built AI bots to practice against

### Enhanced UI Features (NEW!)
- **📊 Real-time Statistics Panel**
  - Bot health and energy bars with live updates
  - Shells fired, hits landed, timeout counts
  - Average tick execution time per bot
  - Performance profiler

- **🎯 Visual Effects**
  - Damage flash effects when bots are hit
  - Explosion animations on projectile impacts
  - Timeout indicators (flashing red)
  - Health bars that update in real-time

- **🗺️ Minimap**
  - Bird's eye view of the entire arena
  - Bot positions and heading indicators
  - Live shell tracking

- **🎨 Radar Visualization**
  - Toggle-able radar cone display
  - Shows detection range and angle
  - Visual feedback for enemy detection

- **🎮 Debug Controls**
  - Pause/Resume match execution
  - Step through ticks one at a time
  - Inspect match state at any point
  - Toggle visual overlays

- **📈 Match History**
  - Persistent match records (stored locally)
  - Winner tracking
  - Match statistics and duration
  - Last 50 matches saved

- **🏆 Tournament Mode**
  - Run multiple consecutive matches
  - Automatic scoring across all games
  - Configurable number of rounds (1-100)
  - Final leaderboard

### Technical Improvements (NEW!)
- **⚡ Performance Optimizations**
  - Spatial hash grid for collision detection
  - Reduces collision checks from O(n²) to O(n)
  - Improved frame rate with many bots

- **🔧 Modern Stack**
  - Node.js 22+ with latest features
  - Express 4.x
  - Socket.IO 4.x with WebSocket support
  - Async/await throughout codebase
  - Modern JavaScript (ES6+)

- **🛡️ Bot Protection**
  - Timeout detection (300ms default)
  - Health penalty for slow bots (-5 health per timeout)
  - Automatic elimination if health reaches 0

## 🚀 Getting Started

### Prerequisites
- Node.js 22.0.0 or higher
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/joeandaverde/bottles.git
cd bottles

# Install dependencies
npm install

# Start the server
npm start
```

The game will be available at `http://localhost:3000`

### TCP Interface (Optional)
A TCP server runs on port 4000, allowing bots written in any language to connect. See `/tcp` directory for details.

## 📝 Writing Your First Bot

Bots are JavaScript modules that export a `name` and a `tick` function:

```javascript
// Simple bot that moves forward and fires
module.exports.name = "MyBot";

module.exports.tick = function (sensors, commands) {
   // Rotate radar to scan for enemies
   commands.radar_heading = sensors.radar_heading + 0.1;

   // If we detect an enemy
   if (sensors.radar.length > 0) {
      var enemy = sensors.radar[0];

      // Aim turret at enemy
      commands.turret_heading = enemy.heading;

      // Fire!
      commands.fire_power = 3;
   }

   // Always move forward
   commands.speed = 5;
};
```

### Sensors Object
Your bot receives sensor data each tick:

```javascript
{
   heading: 1.5,           // Bot's body direction (radians)
   turret_heading: 1.6,    // Turret direction (radians)
   radar_heading: 1.7,     // Radar direction (radians)
   position: { x: 100, y: 200 },  // Bot's position
   speed: 5,               // Current speed
   fire_power: 0,          // Last fire power
   radar: [                // Detected enemies
      {
         name: "EnemyBot",
         distance: 150,
         heading: 0.5
      }
   ],
   ticks: 42              // Current game tick
}
```

### Commands Object
Control your bot by setting command properties:

```javascript
{
   heading: 1.5,          // Desired body direction (max change: 1.5°/tick)
   turret_heading: 1.6,   // Desired turret direction
   radar_heading: 1.7,    // Desired radar direction
   speed: 5,              // Desired speed (-5 to 5)
   fire_power: 3          // Fire power (1-5, costs energy)
}
```

## 🎯 Game Mechanics

### Arena
- Default size: 800x600 pixels
- Bots bounce off walls (automatically constrained)

### Bot Properties
- **Health**: 100 (game over when reaching 0)
- **Energy**: 10 max (regenerates 1 per tick)
- **Radius**: 20 pixels
- **Max Speed**: 5 pixels/tick
- **Max Turn Rate**: 1.5 degrees/tick

### Weapons
- **Fire Power Range**: 1-5
- **Energy Cost**: `(fire_power)^1.5 × 10`
- **Shell Speed**: `fire_power × 4.5` pixels/tick
- **Damage**: Equal to fire_power

### Radar
- **Vision Cone**: 20 degrees
- **Range**: Unlimited (arena-wide)
- **Returns**: Enemy name, distance, and heading

### Timeouts
- **Time Limit**: 300ms per tick
- **Penalty**: -5 health per timeout
- **Effect**: Bots that consistently timeout will be eliminated

## 🎮 UI Controls

### Code Editor
- **Save**: Saves your bot code to browser local storage
- **Update**: Reloads your bot with the new code
- **Restart**: Clones and restarts the current match

### Debug Panel
- **Pause**: Freeze match execution
- **Step**: Execute one tick while paused
- **Resume**: Continue match execution
- **Show Radar Cone**: Toggle radar visualization
- **Show Minimap**: Toggle minimap display

### Tournament Panel
- Set number of matches (1-100)
- Click "Start Tournament" to begin
- View live scores as tournament progresses
- Final leaderboard shows ranking

## 📊 Sample Bots

Four example bots are included:

1. **Seeker** (`samples/seeker.js`)
   - Actively hunts enemies
   - Aims and fires when targets acquired
   - Good for learning offensive strategies

2. **Sentry** (`samples/sentry.js`)
   - Stationary turret style
   - Continuously scans and fires
   - Good for learning defensive strategies

3. **Sprinkler** (`samples/sprinkler.js`)
   - Constant firing while rotating
   - Simple but effective
   - Good for learning basic mechanics

4. **Stump** (`samples/stump.js`)
   - Does nothing (target practice)
   - Useful for testing your bot

## 🔧 Configuration

Matches can be configured with custom parameters:

```javascript
const match = new Match({
   max_ticks: 1000,              // Maximum game length
   max_bot_health: 100,          // Starting health
   bot_radius: 20,               // Bot collision radius
   radar_vision: 0.349,          // Radar cone angle (radians)
   max_heading_delta: 0.026,     // Max turn rate per tick
   max_bot_speed: 5,             // Maximum speed
   max_fire_power: 5,            // Maximum fire power
   max_bot_energy: 10,           // Maximum energy
   bot_timeout: 300,             // Timeout threshold (ms)
   bot_timeout_health_loss: 5,   // Health lost per timeout
   arena: {
      width: 800,
      height: 600
   }
});
```

## 🧪 Testing

Run the test suite:

```bash
npm test
```

Tests cover:
- Match mechanics
- Bot behavior
- Collision detection
- Pause/resume functionality
- Timeout handling
- Spatial hash optimization

## 🏗️ Architecture

### Backend
- **Express 4.x**: Web server and routing
- **Socket.IO 4.x**: Real-time bidirectional communication
- **Match Engine**: Event-driven game loop with async bot ticking
- **Replay Manager**: Records and exports match data

### Frontend
- **PIXI.js**: WebGL/Canvas 2D rendering
- **CodeMirror**: In-browser code editor
- **jQuery**: DOM manipulation
- **Socket.IO Client**: Real-time updates

### Key Files
- `lib/match.js`: Core game engine
- `lib/match_store.js`: Match management
- `lib/replay_manager.js`: Match recording
- `web/controllers/home.js`: Socket.IO event handlers
- `web/public/js/ui_manager.js`: UI and statistics
- `web/public/js/entity_view.js`: Game rendering and effects
- `web/public/js/viewer.js`: PIXI.js setup

## 🤝 Contributing

Contributions are welcome! Please feel free to submit pull requests.

### Development Guidelines
- Use modern JavaScript (ES6+)
- Write tests for new features
- Follow existing code style
- Update documentation

## 📜 License

MIT License - see LICENSE file for details

## 👥 Authors

- **Joe Andaverde** - Original creator
- Enhanced with modern features and UI improvements

## 🙏 Acknowledgments

- Inspired by Robocode and other bot programming games
- Built with amazing open-source libraries
- Thanks to all contributors!

## 🔗 Links

- [Repository](https://github.com/joeandaverde/bottles)
- [Issue Tracker](https://github.com/joeandaverde/bottles/issues)

---

**Have fun coding your bots! May the best algorithm win! 🤖🎮**
