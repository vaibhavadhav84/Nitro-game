using System;

namespace ApexTide
{
    [Serializable]
    public sealed class RaceOptions
    {
        public string type = "race", paint = "#ff5341";
        public int car, track, mode, difficulty = 1, upgrade, control;
        public float sensitivity = 1f, volume = .8f, dx, dy;
        public bool autoGas = true, low, mirror;

        public void Validate()
        {
            car = Math.Clamp(car, 0, 2);
            track = Math.Clamp(track, 0, 2);
            mode = Math.Clamp(mode, 0, 3);
            difficulty = Math.Clamp(difficulty, 0, 2);
            control = Math.Clamp(control, 0, 2);
            upgrade = Math.Clamp(upgrade, 0, 5);
            sensitivity = Math.Clamp(sensitivity, .3f, 2f);
            dx = Math.Clamp(dx, 0, .16f);
            dy = Math.Clamp(dy, 0, .30f);
            volume = Math.Clamp(volume, 0, 1);
        }
    }

    [Serializable]
    public sealed class CarSpec
    {
        public string name;
        public float topKph, accel, handling, capacity, brake;
    }

    [Serializable]
    public sealed class Fleet
    {
        public CarSpec[] cars;
        public float boostDrain, driftGain, steerResponse, gravity;
        public float[] targets;
    }

    public struct Commands
    {
        public float Steer;
        public bool Brake, Gas, Nitro;
    }

    [Serializable]
    public sealed class RaceResult
    {
        public string type = "finish";
        public float time, drift;
        public int position, knockdowns, tricks;
    }
}
