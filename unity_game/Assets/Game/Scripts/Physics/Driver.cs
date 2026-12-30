using System;
using static System.MathF;

namespace ApexTide
{
    // Road-space dynamics. S, X and Y are arc length, lateral displacement and height.
    // Each axis has independent inertia. The driving assist aligns heading with the road.
    public sealed class Driver
    {
        public const float PerfectStart = .48f, PerfectEnd = .85f;
        public readonly int Id;
        public readonly CarSpec Car;
        public readonly float TopSpeed, Acceleration;
        public readonly bool[] Picked;
        public float S, X, Y, Speed, SideSpeed, Steer, Slip, Fuel, Boost, BoostTime;
        public float Respawn, Invincible, Impact, Pitch, Roll, Spin, DriftMetres, Compression;
        public int Gate, Tricks, Knockdowns;
        public bool Drifting, Braking, Perfect, Boosting, InAir, Finished;
        public string Notice;
        public float NoticeTime;
        float vertical, airTime, airtimeMax, trickDirection, slipTime, collisionDelay;
        bool barrel;

        public Driver(int id, CarSpec spec, int upgrade, int capsules)
        {
            Id = id;
            Car = spec;
            Picked = new bool[capsules];
            TopSpeed = spec.topKph / 3.6f * (1 + .02f * upgrade);
            Acceleration = spec.accel * (1 + .05f * upgrade);
            Fuel = spec.capacity * .65f;
            X = id == 0 ? 0 : (id % 2 == 1 ? -4 : 4);
            S = id == 0 ? 0 : 8 * ((id + 1) / 2);
        }

        void Reward(float amount, string message)
        {
            Fuel = Min(Car.capacity, Fuel + amount);
            Notice = message;
            NoticeTime = 1.1f;
        }

        public void Hit(float strength)
        {
            if (collisionDelay > 0) return;
            collisionDelay = .35f;
            Impact = Math.Clamp(strength, .25f, 1);
            Speed *= 1 - Impact * .21f;
        }

        public void Takedown(Driver other)
        {
            Knockdowns++;
            Reward(20, "KNOCKDOWN");
            other.Respawn = 1.4f;
            other.Invincible = 3.2f;
            other.Speed = other.SideSpeed = other.Y = other.Roll = other.Spin = 0;
            other.InAir = other.Boosting = other.Perfect = false;
        }

        public void Step(float dt, Commands input, Fleet fleet, Circuit track)
        {
            Impact = Max(0, Impact - 2.5f * dt);
            Compression = Max(0, Compression - 4 * dt);
            NoticeTime -= dt;
            collisionDelay -= dt;
            Invincible -= dt;
            if (Respawn > 0)
            {
                Respawn -= dt;
                if (Respawn <= 0)
                {
                    X = Id % 2 == 0 ? -6 : 6;
                    Speed = TopSpeed * .38f;
                }
                return;
            }

            if (input.Nitro && !Boosting && Fuel > 5)
            {
                Boosting = true;
                Perfect = false;
                BoostTime = 0;
            }
            else if (input.Nitro && Boosting && !Perfect && BoostTime >= PerfectStart && BoostTime <= PerfectEnd)
            {
                Perfect = true;
                Reward(0, "PERFECT NITRO");
            }
            if (Boosting)
            {
                BoostTime += dt;
                Fuel = Max(0, Fuel - dt * fleet.boostDrain);
                if (Fuel <= 0 || input.Brake) Boosting = Perfect = false;
            }
            Boost += ((Boosting ? (Perfect ? 1.35f : 1) : 0) - Boost) * (1 - Exp(-8 * dt));

            float speedRatio = Min(Speed / TopSpeed, 1);
            Steer += (Math.Clamp(input.Steer, -1, 1) - Steer) * (1 - Exp(-fleet.steerResponse * dt));
            Braking = input.Brake && !InAir;
            if (Braking && Abs(Steer) > .21f && Speed > 15) slipTime = .5f;
            else slipTime -= dt;
            Drifting = slipTime > 0 && !InAir && Speed > 12;
            float driftSign = Abs(Slip) > .15f ? Sign(Slip) : Sign(Steer);
            if (Drifting)
            {
                if (Steer * driftSign < -.25f) slipTime -= 3 * dt;
                float driftDistance = Speed * dt;
                DriftMetres += driftDistance;
                Fuel = Min(Car.capacity, Fuel + driftDistance * fleet.driftGain);
            }
            Slip += ((Drifting ? driftSign * .52f : 0) - Slip) * (1 - Exp(-6 * dt));

            float power = input.Gas ? Acceleration * (1 - .38f * speedRatio * speedRatio) : -6;
            if (Braking) power = Drifting ? -4 : -Car.brake;
            float limit = TopSpeed * (1 + Boost * .22f);
            Speed += dt * (power + Boost * 23);
            if (Speed > limit) Speed = Max(limit, Speed - (20 + Max(0, power) + Boost * 23) * dt);
            Speed = Max(0, Speed);

            float speedGain = Min(1, Speed * .1f);
            float sensitivity = Car.handling / 84 * (1.15f - .25f * speedRatio);
            float targetSide = speedGain * Steer * sensitivity * (Drifting ? 19 : 14);
            float turn = track.Turn(S);
            // Keep a small lateral load through fast corners, reduced by countersteer.
            float lateralAccel = Math.Clamp(-turn * Speed * Speed * (Drifting ? .38f : .22f), -30, 30);
            float response = InAir ? 1.7f : Drifting ? 3.3f : 6;
            SideSpeed += dt * (response * (targetSide - SideSpeed) + lateralAccel);
            X += SideSpeed * dt;
            float old = S;
            S += Speed * dt * Math.Clamp(1 + turn * X, .86f, 1.14f);

            if (!Finished)
            {
                float wall = track.Width(S) - 1.08f;
                float split = track.Divider(S);
                if (Abs(X) > wall)
                {
                    X = Sign(X) * wall;
                    if (SideSpeed * X > 0)
                    {
                        if (Abs(SideSpeed) > 1) Hit(Abs(SideSpeed) / 14);
                        SideSpeed *= -.42f;
                    }
                }
                if (split > 0 && Abs(X) < split + 1)
                {
                    if (Abs(SideSpeed) > 1 || track.Divider(old) == 0) Hit(.65f);
                    X = (X < 0 ? -1 : 1) * (split + 1);
                    SideSpeed = Sign(X) * Max(3, Abs(SideSpeed) * .4f);
                }

                Fly(dt, old, track, fleet.gravity);
                for (int i = 0; i < track.Capsules.Length; i++)
                {
                    var pickup = track.Capsules[i];
                    if (!Picked[i] && Abs(S - pickup.X) < 2.5f && Abs(X - pickup.Y) < 2 && Y < 2)
                    {
                        Picked[i] = true;
                        Reward(27, "NITRO +27");
                    }
                }
                if (Gate < track.Gates.Length && S >= track.Gates[Gate] && old < track.Gates[Gate])
                {
                    Gate++;
                    Reward(3, "CHECKPOINT");
                }
                Finished = S >= track.Length && Gate == track.Gates.Length;
            }
        }

        void Fly(float dt, float old, Circuit track, float gravity)
        {
            if (!InAir)
            {
                float oldY = Y;
                Y = Pitch = 0;
                foreach (var ramp in track.Ramps)
                {
                    if (S < ramp.Start || old >= ramp.Start + ramp.Length || Abs(X - ramp.Lane) > ramp.Width / 2) continue;
                    Y = ramp.Rise(S);
                    Pitch = -Atan((Y - ramp.Rise(S - .25f)) * 4);
                    if (S >= ramp.Start + ramp.Length && Speed > 20)
                    {
                        InAir = true;
                        vertical = Math.Clamp(Speed * .19f, 9, 18);
                        airTime = 0;
                        airtimeMax = (vertical + Sqrt(vertical * vertical + 2 * gravity * Y)) / gravity;
                        barrel = ramp.Roll;
                        trickDirection = barrel ? Sign(ramp.Lane) : 0;
                        Reward(7, "AIR TIME");
                    }
                }
                if (Y == 0 && oldY > .4f)
                {
                    InAir = true;
                    Y = oldY;
                    vertical = airTime = trickDirection = 0;
                    barrel = false;
                    airtimeMax = Sqrt(2 * Y / gravity);
                }
                return;
            }

            airTime += dt;
            Y += vertical * dt - gravity * dt * dt * .5f;
            vertical -= gravity * dt;
            if (!barrel && airTime < airtimeMax * .25f && Abs(Steer) > .32f && trickDirection == 0)
                trickDirection = Sign(Steer);
            float p = Math.Clamp(airTime / airtimeMax, 0, 1);
            float angle = 2 * PI * p*p*(3 - 2*p) * trickDirection;
            Spin = barrel ? 0 : angle;
            Roll = barrel ? angle : 0;
            Pitch = -(1-p) * Atan(vertical / Max(Speed, 1));
            if (Y > 0) return;
            if (Abs(Spin) > 6.1f || Abs(Roll) > 6.1f)
            {
                Tricks++;
                Reward(24, barrel ? "BARREL ROLL" : "FLAT SPIN 360");
            }
            else Reward(9, "CLEAN LANDING");
            Compression = 1;
            InAir = false;
            Y = Roll = Pitch = Spin = vertical = 0;
        }
    }
}
