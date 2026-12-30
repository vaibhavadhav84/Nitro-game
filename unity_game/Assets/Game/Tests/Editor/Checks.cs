using System;
using System.Numerics;

namespace ApexTide
{
    public static class Checks
    {
        static void Check(bool condition, string message)
        {
            if (!condition) throw new InvalidOperationException(message);
        }

        public static void Run(Fleet fleet, Action<string> log)
        {
            var options = new RaceOptions { track = 9, car = -4, upgrade = 6 };
            options.Validate();
            Check(options.track == 2 && options.car == 0 && options.upgrade == 5, "Invalid settings");

            var trial = new Race(new RaceOptions { mode = 1 }, fleet);
            Check(trial.Grid.Length == 1, "Solo trial");
            var car = trial.Player;
            trial.Step(new Commands { Gas = true, Nitro = true });
            for (int i = 0; i < 52; i++) trial.Step(new Commands { Gas = true });
            trial.Step(new Commands { Gas = true, Nitro = true });
            Check(car.Perfect && car.Boosting && car.Fuel < 65, "Perfect nitro window");
            car.Speed = 48;
            for (int i = 0; i < 30; i++) trial.Step(new Commands { Steer = 1, Brake = true });
            Check(car.Drifting && !car.Boosting && car.DriftMetres > 1, "Brake drift");
            for (int i = 0; i < 80; i++) trial.Step(new Commands { Gas = true });
            Check(!car.Drifting && Math.Abs(car.Slip) < .1f, "Grip recovery");

            var ramp = trial.Track.Ramps[1];
            car.S = ramp.Start;
            car.X = ramp.Lane;
            car.Speed = 70;
            for (int i = 0; i < 240; i++) trial.Step(new Commands { Gas = true });
            Check(car.Tricks == 1 && car.Y == 0 && !car.InAir, "Roll and landing");
            car.S = trial.Track.Length - 1;
            trial.Step(new Commands { Gas = true });
            trial.Step(new Commands { Gas = true });
            Check(trial.Result == null, "Checkpoint skipping should prevent finish");

            var knock = new Race(new RaceOptions { mode = 2 }, fleet);
            var victim = knock.Grid[1];
            victim.X = 0;
            victim.S = 4;
            knock.Player.Speed = 35;
            knock.Step(new Commands { Gas = true });
            Check(victim.Respawn > 0 && knock.Player.Knockdowns == 1, "Knockdown");
            for (int i = 0; i < 150; i++) knock.Step(new Commands { Gas = true });
            Check(victim.Respawn <= 0 && victim.Invincible > 0, "Safe respawn");
            log("PASS settings, time trial, boost, drift, grip, jumps, gates and knockdown");

            for (int i = 0; i < 3; i++)
            {
                var race = new Race(new RaceOptions { car = i, track = i, difficulty = i }, fleet);
                Check(race.Grid.Length == 6 && race.Position == 6, "Classic grid");
                Check(Vector3.Distance(race.Track.Center(0), race.Track.Center(race.Track.Length)) < .01f, "Track seam");
                for (int t = 0; t < 90 * 125 && race.Result == null; t++)
                {
                    var input = Rival.Drive(race.Player, race.Grid, race.Track, 1);
                    // Allow all opponents to reach the line before ending the test.
                    if (t < 90 * 42) input = default;
                    race.Step(input);
                }
                foreach (var driver in race.Grid)
                    Check(driver.Finished && driver.Gate == 7, $"Car {driver.Id} stalled at {driver.S}m on track {i}");
                Check(race.Result.position == 6 && race.Result.time < 125, "Rank and time");
                float finish = race.Time;
                race.Step(default);
                Check(race.Time == finish, "Duplicate finish");
                log($"PASS track {i}, {race.Track.Length:F0} m, all cars finished");
            }
        }
    }
}
