using System;
using static System.MathF;

namespace ApexTide
{
    public static class Rival
    {
        public static Commands Drive(Driver car, Driver[] pack, Circuit circuit, int difficulty)
        {
            float look = 18 + car.Speed * .62f;
            float bend = circuit.Turn(car.S + look);
            float corner = Max(Abs(bend), Abs(circuit.Turn(car.S + look * 1.8f)));
            float pace = .79f + .08f * difficulty + (car.Id - 3) * .016f;
            float desiredSpeed = Min(car.TopSpeed * pace, Sqrt((43 + 9 * difficulty) / Max(corner, .0001f)));
            float line = Math.Clamp(bend * 480, -5, 5);
            float lane = line + 2.1f * Sin(car.Id * 2.3f + car.S / 75);
            if (circuit.Divider(car.S + 26) > 0 || circuit.Divider(car.S) > 0)
                lane = car.X < 0 ? -7 : 7;

            // Check both passing lanes against cars ahead and alongside.
            float left = 0, right = 0, gap = 42;
            foreach (var other in pack)
            {
                if (other == car || other.Respawn > 0 || other.Finished) continue;
                float ds = other.S - car.S;
                if (ds < -6 || ds > 42) continue;
                float dx = other.X - car.X;
                if (ds > 0 && Abs(dx) < 2.8f) gap = Min(gap, ds);
                if (Abs(dx - 4) < 3) right += 42 - ds;
                if (Abs(dx + 4) < 3) left += 42 - ds;
            }
            if (gap < 31)
            {
                if (car.X > 5) right += 100;
                if (car.X < -5) left += 100;
                lane = car.X + (left < right || (left == right && car.Id % 2 == 0) ? -4 : 4);
                if (left > 20 && right > 20 && gap < 12) desiredSpeed *= .85f;
            }
            lane = Math.Clamp(lane, -8, 8);
            float error = lane - car.X - car.SideSpeed * .18f;
            float correction = circuit.Turn(car.S) * car.Speed * car.Speed * .0027f;
            bool engage = car.Fuel > 40 && corner < .005f && gap > 15 && car.Speed > 44;
            bool timed = car.Boosting && car.BoostTime > .63f && difficulty == 2;
            return new Commands {
                Steer = Math.Clamp(error * .26f + correction, -1, 1),
                Gas = car.Speed < desiredSpeed || car.Boosting,
                Brake = car.Speed > desiredSpeed + 5 && !car.Boosting,
                Nitro = (!car.Boosting && engage) || timed
            };
        }
    }
}
