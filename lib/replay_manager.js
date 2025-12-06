'use strict';

/**
 * Replay Manager - Records and replays matches
 */
class ReplayManager {
   constructor() {
      this.recordings = new Map();
      this.current_recording = null;
   }

   start_recording(match_id) {
      this.current_recording = {
         match_id: match_id,
         frames: [],
         start_time: Date.now(),
         metadata: {}
      };
      this.recordings.set(match_id, this.current_recording);
   }

   record_frame(match_id, tick_data) {
      const recording = this.recordings.get(match_id);
      if (recording) {
         recording.frames.push({
            tick: tick_data.ticks,
            bots: JSON.parse(JSON.stringify(tick_data.bots)),
            shells: JSON.parse(JSON.stringify(tick_data.shells)),
            timestamp: Date.now()
         });
      }
   }

   stop_recording(match_id, end_data) {
      const recording = this.recordings.get(match_id);
      if (recording) {
         recording.end_time = Date.now();
         recording.end_data = end_data;
         recording.duration = recording.end_time - recording.start_time;
      }
      this.current_recording = null;
   }

   get_recording(match_id) {
      return this.recordings.get(match_id);
   }

   get_all_recordings() {
      return Array.from(this.recordings.values());
   }

   delete_recording(match_id) {
      this.recordings.delete(match_id);
   }

   clear_all() {
      this.recordings.clear();
   }

   // Save recording to JSON
   export_recording(match_id) {
      const recording = this.recordings.get(match_id);
      if (recording) {
         return JSON.stringify(recording, null, 2);
      }
      return null;
   }

   // Load recording from JSON
   import_recording(json_data) {
      try {
         const recording = JSON.parse(json_data);
         this.recordings.set(recording.match_id, recording);
         return recording.match_id;
      } catch (err) {
         throw new Error('Invalid recording data: ' + err.message);
      }
   }
}

module.exports = ReplayManager;
