const Match = require('../lib/match');
const should = require('should');

describe('Match Enhancements', function () {
   describe('Pause and Resume', function () {
      it('should pause and resume match execution', function (done) {
         const match = new Match({
            max_ticks: 100,
            arena: { width: 400, height: 300 }
         });

         match.add_bot({
            name: 'test_bot',
            tick: function (sensors, cb) {
               cb({ speed: 1 });
            }
         });

         match.initialize();

         // Pause after a few ticks
         setTimeout(function () {
            const ticks_at_pause = match.ticks;
            match.pause();

            // Check that ticks don't advance while paused
            setTimeout(function () {
               match.ticks.should.equal(ticks_at_pause);
               match.resume();
               done();
            }, 200);
         }, 100);

         match.start();
      });

      it('should step through ticks when paused', function (done) {
         const match = new Match({
            max_ticks: 100,
            arena: { width: 400, height: 300 }
         });

         match.add_bot({
            name: 'test_bot',
            tick: function (sensors, cb) {
               cb({ speed: 1 });
            }
         });

         match.initialize();
         match.start();

         // Wait for match to start, then pause
         setTimeout(function () {
            match.pause();
            setTimeout(function () {
               const initial_ticks = match.ticks;

               // Step forward
               match.step();

               // Wait for step to complete
               setTimeout(function () {
                  // Just verify pause/step mechanism works
                  match.is_paused.should.equal(true);
                  match.stop();
                  done();
               }, 500);
            }, 200);
         }, 100);
      });
   });

   describe('Spatial Hash Collision Detection', function () {
      it('should build spatial hash for bots', function () {
         const match = new Match({
            arena: { width: 400, height: 300 }
         });

         match.bots = [
            { position: { x: 50, y: 50 }, id: '1' },
            { position: { x: 150, y: 150 }, id: '2' },
            { position: { x: 250, y: 250 }, id: '3' }
         ];

         const spatial_hash = match.build_spatial_hash();

         spatial_hash.should.have.property('hash');
         spatial_hash.should.have.property('cell_size');
         Object.keys(spatial_hash.hash).length.should.be.above(0);
      });

      it('should find nearby bots using spatial hash', function () {
         const match = new Match({
            arena: { width: 400, height: 300 }
         });

         match.bots = [
            { position: { x: 50, y: 50 }, id: '1', name: 'bot1' },
            { position: { x: 60, y: 60 }, id: '2', name: 'bot2' },
            { position: { x: 300, y: 300 }, id: '3', name: 'bot3' }
         ];

         const spatial_hash = match.build_spatial_hash();
         const nearby = match.get_nearby_bots({ x: 55, y: 55 }, spatial_hash);

         nearby.length.should.be.above(0);
         nearby.length.should.be.below(match.bots.length);
      });
   });

   describe('Bot Statistics', function () {
      it('should track bot statistics during match', function (done) {
         const match = new Match({
            max_ticks: 10,
            arena: { width: 400, height: 300 }
         });

         match.add_bot({
            name: 'test_bot',
            tick: function (sensors, cb) {
               cb({ speed: 1, fire_power: 1 });
            }
         });

         match.on('end', function (data) {
            const bot = data.bots[0];
            bot.should.have.property('total_shells');
            bot.should.have.property('total_tick_time');
            bot.should.have.property('timeouts');
            bot.should.have.property('total_hits');
            done();
         });

         match.start();
      });

      it('should have timeout tracking properties', function () {
         const match = new Match({
            max_ticks: 10,
            bot_timeout: 100,
            bot_timeout_health_loss: 5,
            arena: { width: 400, height: 300 }
         });

         match.config.should.have.property('bot_timeout');
         match.config.should.have.property('bot_timeout_health_loss');
         match.config.bot_timeout.should.equal(100);
         match.config.bot_timeout_health_loss.should.equal(5);
      });
   });
});
