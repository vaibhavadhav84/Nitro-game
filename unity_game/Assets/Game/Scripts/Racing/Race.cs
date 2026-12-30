using System;
using static System.MathF;

namespace ApexTide
{
    public sealed class Race
    {
        public const float Tick = 1f / 90;
        public readonly RaceOptions Options;
        public readonly Circuit Track;
        public readonly Fleet Config;
        public readonly Driver[] Grid;
        public Driver Player => Grid[0];
        public float Time { get; private set; }
        public RaceResult Result { get; private set; }
        public int Position
        {
            get
            {
                int position = 1;
                foreach (var car in Grid)
                    if (car != Player && (car.Finished || car.S > Player.S)) position++;
                return position;
            }
        }

        public Race(RaceOptions options, Fleet config)
        {
            options.Validate();
            Options = options;
            Config = config;
            Track = new Circuit(options.track);
            Grid = new Driver[options.mode == 0 || options.mode == 2 ? 6 : 1];
            for (int i = 0; i < Grid.Length; i++)
            {
                int spec = i == 0 ? options.car : (i + 1) % config.cars.Length;
                Grid[i] = new Driver(i, config.cars[spec], i == 0 ? options.upgrade : 0, Track.Capsules.Length);
            }
        }

        public void Step(Commands controls)
        {
            if (Result != null) return;
            Time += Tick;
            foreach (var car in Grid)
            {
                Commands input = car.Id == 0 ? controls : Rival.Drive(car, Grid, Track, Options.difficulty);
                car.Step(Tick, input, Config, Track);
            }
            for (int i = 0; i < Grid.Length; i++)
                for (int j = i + 1; j < Grid.Length; j++)
                    Contact(Grid[i], Grid[j]);

            if (Player.Finished)
                Result = new RaceResult { time = Time, position = Position, tricks = Player.Tricks,
                    knockdowns = Player.Knockdowns, drift = Player.DriftMetres };
        }

        void Contact(Driver a, Driver b)
        {
            if (a.Finished || b.Finished || a.Invincible > 0 || b.Invincible > 0) return;
            float ds = b.S - a.S, dx = b.X - a.X;
            if (Abs(ds) >= 4.35f || Abs(dx) >= 2.1f || Abs(b.Y - a.Y) > 1.3f) return;

            if (Options.mode == 2 && a == Player && (a.Boost > .45f || a.Speed > b.Speed + 9))
            {
                a.Takedown(b);
                return;
            }
            float relative = a.Speed - b.Speed;
            if (ds * relative > 0)
            {
                float impulse = relative * .56f;
                a.Speed -= impulse;
                b.Speed += impulse;
            }
            float sign = dx < 0 ? -1 : 1;
            float spread = (2.1f - Abs(dx)) * .5f;
            a.X -= sign * spread;
            b.X += sign * spread;
            a.SideSpeed -= sign * 3;
            b.SideSpeed += sign * 3;
            float hit = .28f + Abs(relative) * .022f;
            a.Hit(hit);
            b.Hit(hit);
        }
    }
}
