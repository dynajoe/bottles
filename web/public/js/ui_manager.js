/**
 * UI Manager - Handles all UI components including statistics,
 * match info, debug controls, and visual effects
 */
var UIManager = function (game_viewer, socket) {
   this.game_viewer = game_viewer;
   this.socket = socket;
   this.is_paused = false;
   this.current_match_data = null;
   this.match_history = JSON.parse(localStorage.getItem('match_history') || '[]');

   this.init_ui();
   this.init_event_listeners();
};

UIManager.prototype.init_ui = function () {
   // Create statistics panel
   const stats_html = `
      <div id="stats-panel" class="ui-panel">
         <h3>Match Statistics</h3>
         <div id="match-info">
            <div class="stat-row">
               <span class="label">Tick:</span>
               <span id="tick-count">0</span>
            </div>
            <div class="stat-row">
               <span class="label">Status:</span>
               <span id="match-status">Waiting</span>
            </div>
         </div>
         <div id="bot-stats"></div>
      </div>
   `;

   // Create debug controls
   const debug_html = `
      <div id="debug-panel" class="ui-panel">
         <h3>Debug Controls</h3>
         <button id="btn-pause">Pause</button>
         <button id="btn-step" disabled>Step</button>
         <button id="btn-resume" disabled>Resume</button>
         <div class="stat-row">
            <label>
               <input type="checkbox" id="show-radar-cone">
               Show Radar Cone
            </label>
         </div>
         <div class="stat-row">
            <label>
               <input type="checkbox" id="show-minimap" checked>
               Show Minimap
            </label>
         </div>
      </div>
   `;

   // Create minimap
   const minimap_html = `
      <div id="minimap-panel" class="ui-panel">
         <h3>Minimap</h3>
         <canvas id="minimap" width="160" height="120"></canvas>
      </div>
   `;

   // Create match history panel
   const history_html = `
      <div id="history-panel" class="ui-panel">
         <h3>Match History</h3>
         <div id="history-list"></div>
         <button id="btn-clear-history">Clear History</button>
      </div>
   `;

   // Create tournament panel
   const tournament_html = `
      <div id="tournament-panel" class="ui-panel">
         <h3>Tournament Mode</h3>
         <div class="stat-row">
            <label>Matches:</label>
            <input type="number" id="tournament-matches" value="5" min="1" max="100">
         </div>
         <button id="btn-start-tournament">Start Tournament</button>
         <div id="tournament-results"></div>
      </div>
   `;

   // Create error display
   const error_html = `
      <div id="error-panel" class="ui-panel error-panel hide">
         <h3>Bot Errors</h3>
         <div id="error-list"></div>
      </div>
   `;

   // Add all panels to the page
   $('#viewer').after(stats_html);
   $('#stats-panel').after(debug_html);
   $('#debug-panel').after(minimap_html);
   $('#minimap-panel').after(history_html);
   $('#history-panel').after(tournament_html);
   $('#tournament-panel').after(error_html);

   this.update_history_display();
};

UIManager.prototype.init_event_listeners = function () {
   const self = this;

   // Debug controls
   $('#btn-pause').click(function () {
      self.pause_match();
   });

   $('#btn-step').click(function () {
      self.step_match();
   });

   $('#btn-resume').click(function () {
      self.resume_match();
   });

   $('#show-radar-cone').change(function () {
      self.toggle_radar_cone($(this).is(':checked'));
   });

   $('#show-minimap').change(function () {
      $('#minimap-panel').toggle($(this).is(':checked'));
   });

   // Match history
   $('#btn-clear-history').click(function () {
      self.clear_history();
   });

   // Tournament
   $('#btn-start-tournament').click(function () {
      self.start_tournament();
   });
};

UIManager.prototype.pause_match = function () {
   this.is_paused = true;
   this.socket.emit('pause');
   $('#btn-pause').prop('disabled', true);
   $('#btn-step').prop('disabled', false);
   $('#btn-resume').prop('disabled', false);
   $('#match-status').text('Paused');
};

UIManager.prototype.step_match = function () {
   this.socket.emit('step');
};

UIManager.prototype.resume_match = function () {
   this.is_paused = false;
   this.socket.emit('resume');
   $('#btn-pause').prop('disabled', false);
   $('#btn-step').prop('disabled', true);
   $('#btn-resume').prop('disabled', true);
   $('#match-status').text('Running');
};

UIManager.prototype.toggle_radar_cone = function (show) {
   this.show_radar_cone = show;
};

UIManager.prototype.update_stats = function (data) {
   if (!data) return;

   this.current_match_data = data;

   // Update tick count
   $('#tick-count').text(data.ticks || 0);

   // Update bot statistics
   const bots = data.bots || [];
   let html = '';

   bots.forEach(function (bot) {
      const health_percent = Math.max(0, bot.health);
      const energy_percent = Math.max(0, (bot.energy / 10) * 100);
      const avg_tick_time = bot.total_tick_time && bot.total_tick_time > 0
         ? (bot.total_tick_time / data.ticks).toFixed(2)
         : '0.00';

      html += `
         <div class="bot-stat-card" data-bot-name="${bot.name}">
            <h4>${bot.name}</h4>
            <div class="stat-row">
               <span class="label">Health:</span>
               <div class="progress-bar">
                  <div class="progress-fill health" style="width: ${health_percent}%"></div>
               </div>
               <span class="value">${bot.health.toFixed(0)}</span>
            </div>
            <div class="stat-row">
               <span class="label">Energy:</span>
               <div class="progress-bar">
                  <div class="progress-fill energy" style="width: ${energy_percent}%"></div>
               </div>
               <span class="value">${bot.energy.toFixed(1)}</span>
            </div>
            <div class="stat-row">
               <span class="label">Shells:</span>
               <span class="value">${bot.total_shells || 0}</span>
            </div>
            <div class="stat-row">
               <span class="label">Hits:</span>
               <span class="value">${bot.total_hits || 0}</span>
            </div>
            <div class="stat-row">
               <span class="label">Timeouts:</span>
               <span class="value timeout-count">${bot.timeouts || 0}</span>
            </div>
            <div class="stat-row">
               <span class="label">Avg Tick:</span>
               <span class="value">${avg_tick_time}ms</span>
            </div>
         </div>
      `;
   });

   $('#bot-stats').html(html);

   // Update minimap
   this.update_minimap(data);
};

UIManager.prototype.update_minimap = function (data) {
   const canvas = document.getElementById('minimap');
   if (!canvas) return;

   const ctx = canvas.getContext('2d');
   const config = data.config || { arena: { width: 400, height: 300 } };
   const scale_x = 160 / config.arena.width;
   const scale_y = 120 / config.arena.height;

   // Clear canvas
   ctx.fillStyle = '#000';
   ctx.fillRect(0, 0, 160, 120);

   // Draw bots
   (data.bots || []).forEach(function (bot) {
      const x = bot.position.x * scale_x;
      const y = bot.position.y * scale_y;

      // Bot health determines color intensity
      const health_ratio = Math.max(0, bot.health / 100);
      ctx.fillStyle = `rgba(0, ${255 * health_ratio}, 0, 0.8)`;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();

      // Draw heading
      ctx.strokeStyle = 'rgba(0, 255, 0, 0.5)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(
         x + Math.cos(bot.heading) * 8,
         y - Math.sin(bot.heading) * 8
      );
      ctx.stroke();
   });

   // Draw shells
   ctx.fillStyle = 'rgba(255, 0, 0, 0.8)';
   (data.shells || []).forEach(function (shell) {
      const x = shell.position.x * scale_x;
      const y = shell.position.y * scale_y;
      ctx.fillRect(x - 1, y - 1, 2, 2);
   });
};

UIManager.prototype.show_error = function (bot_name, error) {
   $('#error-panel').removeClass('hide');
   const error_html = `
      <div class="error-item">
         <strong>${bot_name}:</strong> ${error}
      </div>
   `;
   $('#error-list').prepend(error_html);

   // Limit to 10 errors
   $('#error-list .error-item').slice(10).remove();
};

UIManager.prototype.on_match_end = function (data) {
   $('#match-status').text('Ended: ' + data.reason);

   // Determine winner
   let winner = 'No winner';
   if (data.bots && data.bots.length === 1) {
      winner = data.bots[0].name;
   } else if (data.bots && data.bots.length > 1) {
      // Find bot with highest health
      const sorted = data.bots.sort((a, b) => b.health - a.health);
      winner = sorted[0].name;
   }

   // Add to match history
   this.add_to_history({
      date: new Date().toISOString(),
      ticks: data.ticks,
      reason: data.reason,
      winner: winner,
      bots: data.bots
   });

   // Show winner
   this.show_winner(winner, data);
};

UIManager.prototype.show_winner = function (winner, data) {
   const overlay = `
      <div id="winner-overlay">
         <div class="winner-content">
            <h1>Match Complete!</h1>
            <h2>Winner: ${winner}</h2>
            <p>Ticks: ${data.ticks}</p>
            <p>Reason: ${data.reason}</p>
            <button onclick="$('#winner-overlay').remove()">Close</button>
         </div>
      </div>
   `;
   $('body').append(overlay);
};

UIManager.prototype.add_to_history = function (match_data) {
   this.match_history.unshift(match_data);
   if (this.match_history.length > 50) {
      this.match_history = this.match_history.slice(0, 50);
   }
   localStorage.setItem('match_history', JSON.stringify(this.match_history));
   this.update_history_display();
};

UIManager.prototype.update_history_display = function () {
   let html = '';
   this.match_history.slice(0, 10).forEach(function (match, index) {
      const date = new Date(match.date).toLocaleString();
      html += `
         <div class="history-item">
            <div><strong>#${index + 1}</strong> ${date}</div>
            <div>Winner: ${match.winner}</div>
            <div>Ticks: ${match.ticks} (${match.reason})</div>
         </div>
      `;
   });
   $('#history-list').html(html || '<p>No matches yet</p>');
};

UIManager.prototype.clear_history = function () {
   this.match_history = [];
   localStorage.setItem('match_history', '[]');
   this.update_history_display();
};

UIManager.prototype.start_tournament = function () {
   const matches = parseInt($('#tournament-matches').val());
   if (matches < 1 || matches > 100) {
      alert('Please enter a number between 1 and 100');
      return;
   }

   this.socket.emit('start_tournament', { matches: matches });
   $('#tournament-results').html('<p>Tournament starting...</p>');
};

UIManager.prototype.on_tournament_update = function (data) {
   let html = `<p>Match ${data.current} of ${data.total}</p>`;
   html += '<div class="tournament-scores">';
   for (const bot_name in data.scores) {
      html += `<div>${bot_name}: ${data.scores[bot_name]} wins</div>`;
   }
   html += '</div>';
   $('#tournament-results').html(html);
};

UIManager.prototype.on_tournament_complete = function (data) {
   let html = '<h4>Tournament Complete!</h4>';
   const sorted = Object.entries(data.scores).sort((a, b) => b[1] - a[1]);
   html += '<ol class="tournament-final">';
   sorted.forEach(([name, wins]) => {
      html += `<li>${name}: ${wins} wins</li>`;
   });
   html += '</ol>';
   $('#tournament-results').html(html);
};
