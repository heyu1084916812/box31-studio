// Register all event handlers before building the first form or requesting a frame.
(function (ui) {
  'use strict';
  const app = ui.createSession();
  app.icons = ui.icons(app);
  app.history = ui.history(app);
  app.sidebar = ui.sidebar(app);
  app.fields = ui.fields(app);
  app.parameters = ui.parameters(app);
  app.validation = ui.validation(app);
  app.render = ui.render(app);
  app.drawing = ui.drawing(app);
  app.viewport = ui.viewport(app);
  ui.gestures(app);
  app.playback = ui.playback(app);
  app.artwork = ui.artwork(app);
  app.finishes = ui.finishes(app);
  ui.commands(app);
  app.library = ui.library(app);
  app.sync = ui.sync(app);
  ui.appearance(app);
  app.projects = ui.projects(app);

  app.parameters.form();
  app.history.buttons();
  app.viewport.setMode(app.viewport.narrow ? 'flat' : 'both');
  app.render.refresh();
  ui.updates(app);
  requestAnimationFrame(app.projects.baseline);
})(window.Box31.ui);
