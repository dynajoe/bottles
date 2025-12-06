$(document).ready(function () {
   var code = localStorage.getItem('code');

   if (code) $('#code').val(code);

   var editor = CodeMirror.fromTextArea(document.getElementById("code"), {
      lineNumbers: true,
      value: code,
      matchBrackets: true,
      continueComments: "Enter",
      theme: 'ambiance',
      extraKeys: {"Ctrl-Q": "toggleComment"},
      tabSize: 3,
      lineWrapping: true
   });

   var socket = io();
   var game_viewer = new GameViewer();

   $('#viewer').append(game_viewer.view);

   var is_started = false;
   var brain = new KeyboardBrain();
   var entity_viewer = new EntityViewer(game_viewer);
   var ui_manager = new UIManager(game_viewer, socket);

   socket.on('start', function (data) {
      game_viewer.clear();
      entity_viewer = new EntityViewer(game_viewer);
      entity_viewer.set_data(data);
      $('#viewer-overlay').addClass('hide');
      $('#match-status').text('Running');
      ui_manager.update_stats(data);
   });

   socket.on('end', function (data) {
      console.log(data);
      ui_manager.on_match_end(data);
   });

   socket.on('brain_tick', function (sensors) {
      brain.tick(sensors, function (cmds) {
         socket.emit('brain_tick', cmds);
      });
   });

   socket.on('tick', function (data) {
      entity_viewer.set_data(data);
      ui_manager.update_stats(data);
   });

   socket.on('brain_timeout', function (ticks) {
      console.log('Bot timed out at tick', ticks);
      entity_viewer.show_timeout_effect(brain.name);
   });

   socket.on('bot_hit', function (bot) {
      console.log('Bot hit:', bot.name);
   });

   socket.on('tournament_update', function (data) {
      ui_manager.on_tournament_update(data);
   });

   socket.on('tournament_complete', function (data) {
      ui_manager.on_tournament_complete(data);
   });

   // Connect radar cone toggle
   $('#show-radar-cone').change(function () {
      entity_viewer.toggle_radar_cone($(this).is(':checked'));
   });

   var is_joined = false;

   var update_brain = function () {
      var code = editor.getDoc().getValue();
      brain = wrap_brain(code);

   };

   $('#brain-editor .save').click(function () {
      var code = editor.getDoc().getValue();
      localStorage.setItem('code', code);
   });

   $('#brain-editor .restart').click(function () {
      socket.emit('restart');
   });

   $('#brain-editor .update').click(function () {
     update_brain();
   });

   $('#waiting a.add-comp-type').click(function () {
      var type = $('input', $(this)).val();
      socket.emit('add_comp', type);
   });

   $('#waiting a.add-comp').click(function () {
      var type = $('#comp').val();
      socket.emit('add_comp', type);
   });

   $('#waiting a.start').click(function () {
      socket.emit('start');
   });

   $('#join-game form').submit(function () {
      var $this = $(this);

      update_brain();

      $('#join-game').addClass('hide');

      socket.emit('join', $('input', $this).val(), brain.name);

      return false;
   });

   var wrap_brain = function (code) {
      var module = { exports: {} };
      var exports = module.exports;

      (function (module, exports) {
         eval(code);
      })(module, exports);

      return module.exports;
   };
});
