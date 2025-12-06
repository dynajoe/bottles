var EntityViewer = function (game_viewer) {
	this.game_viewer = game_viewer;
	this.body_texture = PIXI.Texture.fromImage("/images/body.png");
   this.radar_texture = PIXI.Texture.fromImage("/images/radar_new.png");
   this.turret_texture = PIXI.Texture.fromImage("/images/turret.png");
   this.shell_texture = PIXI.Texture.fromImage("/images/bullet.png");
	this.is_started = false;
   this.config = undefined;
   this.bots = {};
   this.shells = {};
   this.show_radar_cone = false;
   this.radar_cones = {};
   this.explosion_effects = [];
   this.previous_bot_health = {};
};

EntityViewer.prototype.translate = function (pos, max) {
   return max - pos;
};

EntityViewer.prototype.add_health_bar = function (b, health) {
   if (b.health_bar)
      b.removeChild(b.health_bar);

   var graphics = new PIXI.Graphics();
   graphics.lineStyle(3, 0xFF0000); 
   graphics.moveTo(-20, 25);
   graphics.lineTo(-20 + 40 * health, 25);
   
   b.addChild(graphics);
   b.health_bar = graphics;
};

EntityViewer.prototype.add_bot = function (b, config) {
   var bot = new PIXI.Sprite(this.body_texture);
   var turret = new PIXI.Sprite(this.turret_texture);
   var radar = new PIXI.Sprite(this.radar_texture);
   var flag = new PIXI.Text(b.name, {fill:'red'});

   bot.other_sprites = {
      turret: turret,
      radar: radar,
      flag: flag,
   };

   this.add_health_bar(bot, b.health / 100);
   
   var x = b.position.x;
   var y = this.translate(b.position.y, config.arena.height);

   bot.anchor.x = 0.5;
   bot.anchor.y = 0.5;

   turret.anchor.x = 0.5;
   turret.anchor.y = 0.5;

   radar.anchor.x = 0.5;
   radar.anchor.y = 0.5;

   flag.anchor.x = 0.5;
   flag.anchor.y = -.7;

   bot.position.x = x;
   bot.position.y = y;

   turret.position.x = x;
   turret.position.y = y;

   radar.position.x = x;
   radar.position.y = y;

   flag.position.x = x;
   flag.position.y = y;
   flag.height = bot.height;
   flag.width = bot.width;

   this.game_viewer.stage.addChild(bot);
   this.game_viewer.stage.addChild(turret);
   this.game_viewer.stage.addChild(radar);
   this.game_viewer.stage.addChild(flag);

   var graphics = new PIXI.Graphics();
   graphics.lineStyle(3, 0xFF0000); 
   graphics.drawCircle(x, y, config.bot_radius);


   this.game_viewer.stage.addChild(graphics);
   bot.name = b.name;
   bot.turret = turret;
   bot.radar = radar;
   bot.flag = flag;

   this.bots[b.name] = bot;
};


EntityViewer.prototype.add_shell = function (s, config) {
   var shell = new PIXI.Sprite(this.shell_texture);

   var x = s.position.x;
   var y = this.translate(s.position.y, config.arena.height);

   shell.anchor.x = 0.5;
   shell.anchor.y = 0.5;
   shell.position.x = x;
   shell.position.y = y;
   this.game_viewer.stage.addChild(shell);

   this.shells[s.id] = shell;
};

EntityViewer.prototype.remove_bot = function (bot) {
   var associatedSprites = bot.other_sprites;
   if(associatedSprites){
      for(var key in associatedSprites){
         this.game_viewer.stage.removeChild(associatedSprites[key])
         delete(associatedSprites[key])
      }
   }
   this.game_viewer.stage.removeChild(bot);
}
      
EntityViewer.prototype.start = function (data) {
   this.is_started = true;
   this.config = data.config;

   var bots = data.bots || [];
   for (var i = 0; i < bots.length; i++) {
      var b = bots[i];
      this.add_bot(b, data.config);
   }

   var shells = data.shells || [];
   for (var i = 0; i < shells.length; i++) {
      var s = shells[i];
      this.add_shell(s, data.config);
   }
};

EntityViewer.prototype.set_data = function (data) {
   if (!this.is_started) {
      this.start(data);
   }

   var live_bots = {};

   for (var i = 0; i < data.bots.length; i++) {
      var b = data.bots[i];
      var bot = this.bots[b.name];
      if (!bot) continue;

      var x = b.position.x;
      var y = this.translate(b.position.y, data.config.arena.height);
      
      this.add_health_bar(bot, b.health / 100);

      bot.position.x = x;
      bot.position.y = y;
      bot.turret.position.x = x;
      bot.turret.position.y = y;
      bot.radar.position.x = x;
      bot.radar.position.y = y;
      bot.flag.position.x = x;
      bot.flag.position.y = y;
      bot.rotation = b.heading;
      bot.radar.rotation = b.radar_heading;
      bot.turret.rotation = b.turret_heading;
      live_bots[b.name] = b;
   }

   var live_shells = {};
   for (var i = 0; i < data.shells.length; i++) {
      var s = data.shells[i];
      
      if (this.shells[s.id]) {
         var x = s.position.x;
         var y = this.translate(s.position.y, data.config.arena.height);
      
         this.shells[s.id].position.x = x;
         this.shells[s.id].position.y = y;
      }
      else {
         this.add_shell(s, data.config);
      }   

      live_shells[s.id] = s;
   }

   for (var s in this.shells) {
      if (!live_shells[s]) {
         this.game_viewer.stage.removeChild(this.shells[s])
         delete this.shells[s];
      }
   }

   for (var b in this.bots) {
      if (!live_bots[b]) {
         this.remove_bot(this.bots[b]);
         delete this.bots[b];
      }
   }

   // Check for damage and show effects
   this.check_damage_effects(data.bots);

   // Update radar cones if enabled
   if (this.show_radar_cone) {
      this.update_radar_cones(data.bots, data.config);
   } else {
      this.clear_radar_cones();
   }
};

EntityViewer.prototype.check_damage_effects = function (bots) {
   var self = this;
   bots.forEach(function (b) {
      var bot = self.bots[b.name];
      if (!bot) return;

      // Check if health decreased
      var prev_health = self.previous_bot_health[b.name] || b.health;
      if (b.health < prev_health) {
         self.show_damage_effect(bot, b.position, self.config);
      }

      // Store current health
      self.previous_bot_health[b.name] = b.health;
   });
};

EntityViewer.prototype.show_damage_effect = function (bot, position, config) {
   var graphics = new PIXI.Graphics();
   var x = position.x;
   var y = this.translate(position.y, config.arena.height);

   // Create explosion effect
   graphics.beginFill(0xFF0000, 0.8);
   graphics.drawCircle(x, y, 5);
   graphics.endFill();

   this.game_viewer.stage.addChild(graphics);

   // Animate and remove
   var alpha = 1;
   var scale = 1;
   var animate_explosion = function () {
      alpha -= 0.05;
      scale += 0.2;
      graphics.alpha = alpha;
      graphics.scale.x = scale;
      graphics.scale.y = scale;

      if (alpha <= 0) {
         this.game_viewer.stage.removeChild(graphics);
      } else {
         requestAnimationFrame(animate_explosion.bind(this));
      }
   }.bind(this);

   requestAnimationFrame(animate_explosion);

   // Flash bot red briefly
   if (bot) {
      var original_tint = bot.tint;
      bot.tint = 0xFF0000;
      setTimeout(function () {
         bot.tint = original_tint;
      }, 100);
   }
};

EntityViewer.prototype.show_timeout_effect = function (bot_name) {
   var bot = this.bots[bot_name];
   if (!bot) return;

   // Flash the bot
   var flash_count = 0;
   var flash_interval = setInterval(function () {
      bot.alpha = bot.alpha === 1 ? 0.3 : 1;
      flash_count++;
      if (flash_count >= 6) {
         bot.alpha = 1;
         clearInterval(flash_interval);
      }
   }, 100);
};

EntityViewer.prototype.update_radar_cones = function (bots, config) {
   var self = this;

   // Clear old cones
   this.clear_radar_cones();

   // Draw new cones
   bots.forEach(function (b) {
      var graphics = new PIXI.Graphics();
      var x = b.position.x;
      var y = self.translate(b.position.y, config.arena.height);
      var radar_heading = b.radar_heading;
      var vision = config.radar_vision || Math.PI / 9; // 20 degrees

      graphics.beginFill(0x00FF00, 0.1);
      graphics.lineStyle(1, 0x00FF00, 0.3);
      graphics.moveTo(x, y);

      // Draw radar cone arc
      var start_angle = -radar_heading - vision / 2 - Math.PI / 2;
      var end_angle = -radar_heading + vision / 2 - Math.PI / 2;
      graphics.arc(x, y, 100, start_angle, end_angle);
      graphics.lineTo(x, y);
      graphics.endFill();

      self.game_viewer.stage.addChild(graphics);
      self.radar_cones[b.name] = graphics;
   });
};

EntityViewer.prototype.clear_radar_cones = function () {
   for (var name in this.radar_cones) {
      this.game_viewer.stage.removeChild(this.radar_cones[name]);
   }
   this.radar_cones = {};
};

EntityViewer.prototype.toggle_radar_cone = function (show) {
   this.show_radar_cone = show;
   if (!show) {
      this.clear_radar_cones();
   }
};

