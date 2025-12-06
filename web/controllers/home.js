const Match = require('../../lib/match');
const util = require('../../lib/util');
const _ = require('underscore');

const template_brains = {
   seeker: require('../../samples/seeker'),
   sentry: require('../../samples/sentry'),
   sprinkler: require('../../samples/sprinkler'),
   stump: require('../../samples/stump'),
   _default: require('../../samples/stump'),
};

// Socket.IO 4.x uses socket.data for custom data storage
const get_id = function (socket) {
   return socket.request.session_id || socket.id;
};

const get_data = function (socket, key) {
   return socket.data[key];
};

const get_current_match = async function (socket, match_store) {
   const match_id = get_data(socket, 'current_match_id');
   return new Promise((resolve, reject) => {
      match_store.find_by_id(match_id, (err, match) => {
         if (err) reject(err);
         else resolve(match);
      });
   });
};

const set_data = function (socket, key, value) {
   socket.data[key] = value;
   log('set ' + key + ' = ' + value + ' for ' + get_id(socket));
};

var log = function () {
   var last_log = null;
   return function (message) {
      if (last_log && new Date().getTime() - last_log > 20)
         console.log('');

      console.log(message);
      last_log = new Date().getTime();
   }
}();

var get_default_brain = function () {
   var random_name = function () {
      var names = ['hulk','spider','smash','robot','ninja','stalqr','tank'];
      return names[Math.floor(Math.random() * names.length)];
   };
   return 'module.exports.name = "' + random_name() + '";\r\n' +
          'module.exports.tick = ' + require('../../samples/seeker').tick.toString();
};

var new_socket_brain = function (socket, name) {
   log('new socket brain ' + get_id(socket));
   var callback = null;
   
   socket.on('brain_tick', function (commands) {
      if (callback) {
         callback(commands);
         callback = null;
      }
   });

   return {
      name: name ? name : socket.id,
      id: get_id(socket),
      socket: socket,
      timed_out: function (ticks) {
         socket.emit('brain_timeout', ticks);
      },
      tick: function (sensors, cb) {
         socket.emit('brain_tick', sensors);
         callback = cb;
      }
   };
};

var register_with_match = function (match) {
   log('registering match handlers ' + match.id);

   var match_started = function (data) {
      log('match started ' + match.id);
      match.bots.forEach(function (b) {
         if (match.brains[b.id].socket) {
            match.brains[b.id].socket.emit('start', data);
         }
      });
   };

   var bot_entered = function (bot) {
      log('bot ' + bot.name + '('  + bot.id +') entered ' + match.id);
      match.bots.forEach(function (b) {
         if (match.brains[b.id].socket && bot.id != b.id) {
            match.brains[b.id].socket.emit('bot_entered', bot);
         }
      });
   };

   var match_tick = function (data) {
      match.bots.forEach(function (b) {
         if (match.brains[b.id].socket) {
            match.brains[b.id].socket.emit('tick', data);
         }
      });
   };

   var match_ended = function (data) {
      log('match ended (' + data.ticks + ' ' + data.reason + ') ' + match.id);

      match.removeListener('start', match_started);
      match.removeListener('bot_entered', bot_entered);
      match.removeListener('tick', match_tick);
      match.bots.forEach(function (b) {
         if (match.brains[b.id].socket) {
            match.brains[b.id].socket.emit('end', data);
         }
      });
   };

   match.once('start', match_started);
   match.once('end', match_ended);
   match.on('bot_entered', bot_entered);
   match.on('tick', match_tick);
};

const setup_socket = function (socket, match_store) {
   log('setting up socket ' + get_id(socket));

   // Debug controls - pause/resume/step
   socket.on('pause', async function () {
      log('pause sent from ' + get_id(socket));
      try {
         const match = await get_current_match(socket, match_store);
         if (match) {
            match.pause();
         }
      } catch (err) {
         log('Error pausing match: ' + err.message);
      }
   });

   socket.on('resume', async function () {
      log('resume sent from ' + get_id(socket));
      try {
         const match = await get_current_match(socket, match_store);
         if (match) {
            match.resume();
         }
      } catch (err) {
         log('Error resuming match: ' + err.message);
      }
   });

   socket.on('step', async function () {
      log('step sent from ' + get_id(socket));
      try {
         const match = await get_current_match(socket, match_store);
         if (match) {
            match.step();
         }
      } catch (err) {
         log('Error stepping match: ' + err.message);
      }
   });

   // Tournament mode
   socket.on('start_tournament', async function (options) {
      log('tournament start requested from ' + get_id(socket));
      try {
         const match = await get_current_match(socket, match_store);
         if (match) {
            const num_matches = options.matches || 5;
            const tournament_scores = {};

            // Initialize scores
            for (const id in match.brains) {
               const brain = match.brains[id];
               const name = brain.name || brain.id;
               tournament_scores[name] = 0;
            }

            let current_match_num = 0;

            const run_next_match = function () {
               if (current_match_num >= num_matches) {
                  // Tournament complete
                  for (const id in match.brains) {
                     if (match.brains[id].socket) {
                        match.brains[id].socket.emit('tournament_complete', {
                           scores: tournament_scores
                        });
                     }
                  }
                  return;
               }

               current_match_num++;

               // Clone and start new match
               const tournament_match = match.clone();
               tournament_match.once('end', function (data) {
                  // Determine winner and update scores
                  if (data.bots && data.bots.length === 1) {
                     const winner_name = data.bots[0].name;
                     tournament_scores[winner_name] = (tournament_scores[winner_name] || 0) + 1;
                  } else if (data.bots && data.bots.length > 1) {
                     // Highest health wins
                     const sorted = data.bots.sort((a, b) => b.health - a.health);
                     const winner_name = sorted[0].name;
                     tournament_scores[winner_name] = (tournament_scores[winner_name] || 0) + 1;
                  }

                  // Send update
                  for (const id in match.brains) {
                     if (match.brains[id].socket) {
                        match.brains[id].socket.emit('tournament_update', {
                           current: current_match_num,
                           total: num_matches,
                           scores: tournament_scores
                        });
                     }
                  }

                  // Run next match after delay
                  setTimeout(run_next_match, 1000);
               });

               match_store.add(tournament_match);
               tournament_match.start();
            };

            run_next_match();
         }
      } catch (err) {
         log('Error starting tournament: ' + err.message);
      }
   });

   socket.on('restart', async function () {
      log('restart sent from ' + get_id(socket));

      try {
         const old_match = await get_current_match(socket, match_store);
         if (old_match) {
            old_match.stop();

            const new_match = old_match.clone();
            log('cloned match ' + old_match.id + ' to ' + new_match.id);

            for (const id in old_match.brains) {
               if (old_match.brains[id].socket)
                  set_data(old_match.brains[id].socket, 'current_match_id', new_match.id);
            }

            match_store.add(new_match);
            new_match.start();
         }
         else {
            log('No match found');
         }
      } catch (err) {
         log('Error restarting match: ' + err.message);
      }
   });

   let computerId = 0;
   const create_computer_bot = function(brainName){
      const bot = create_computer_brain(brainName);
      return {
         name: (bot.name ? bot.name : 'Computah') + computerId++,
         tick: bot.tick,
      };
   };
   const create_computer_brain = function(brainName){
      const brain = template_brains[brainName];
      return brain ? brain : template_brains._default;
   };

   socket.on('add_comp', async function (brainName) {
      log('adding computer bot from ' + get_id(socket) + ': ' + brainName);

      try {
         const match = await get_current_match(socket, match_store);
         if (match) {
            match.add_bot(create_computer_bot(brainName));
         }
      } catch (err) {
         log('Error adding computer bot: ' + err.message);
      }
   });

   socket.on('start', async function () {
      log('start sent from ' + get_id(socket));

      try {
         const match = await get_current_match(socket, match_store);
         if (match) {
            match.start();
         }
      } catch (err) {
         log('Error starting match: ' + err.message);
      }
   });

   socket.on('join', function (match_id, optional_name) {
      log('join sent from ' + get_id(socket));

      match_store.find_by_id(match_id, function (err, match) {
         if (!match) {
            match = new Match({
               arena: { width: 400, height: 300 }
            });

            match_id = match.id;
            match_store.add(match);
         }

         const current_match_id = get_data(socket, 'current_match_id');
         if (current_match_id === match_id)
            return;

         match.add_bot(new_socket_brain(socket, optional_name));
         set_data(socket, 'current_match_id', match_id);
      });
   });
};

module.exports = function (app, io, match_store) {
   match_store.on('new', function (match) {
      log('new match created ' + match.id);
      register_with_match(match);
   });

   io.on('connection', function (socket) {   
      setup_socket(socket, match_store);
   });

   app.get('/', function (req, res) {
      res.render('index', {
         default_brain: get_default_brain(),
         random_match_id: util.generate_id()
      });
   });
};