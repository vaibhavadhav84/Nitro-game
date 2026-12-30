using NUnit.Framework;
using UnityEngine;

namespace ApexTide
{
    public sealed class SimulationTests
    {
        [Test]
        public void VerifyRaceSimulation()
        {
            var fleet = JsonUtility.FromJson<Fleet>(Resources.Load<TextAsset>("Fleet").text);
            Checks.Run(fleet, Debug.Log);
        }
    }
}
