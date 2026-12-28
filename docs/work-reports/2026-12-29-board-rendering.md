# Board rendering and SDK 0.9.0

Baseline main 4a5a36f401f1cfcb6dac058387b90a38d6e395d5. The motivating workload is a static board with pointer-driven updates. Graphics adds Box and Circle compositions without physics, Tilemap adds GridView for placement, picking and live data refresh, and Web adds RenderMode and requestRender. Frame stepping remains continuous to preserve input and timers. Demand tracking compares visual state each frame because Transform fields are mutable. Canvas UI and virtual controls retain continuous presentation.

Initial checkpoint: npm ci succeeded. Selected Graphics and Tilemap 0.2.0, Core and Web 0.9.0 and the dependent Animation, Character and Collision World patch versions with version:sdk. Unit and browser tests, distribution, integration and registry verification pending.
