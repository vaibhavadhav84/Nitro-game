import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:velocity/services/profile.dart';

const result = {
  'position': 1,
  'time': 39.5,
  'tricks': 1,
  'knockdowns': 0,
  'drift': 4.4,
};
void main() {
  test('upgrades respect the wallet, level cap and locks', () {
    final p = Profile();
    expect(p.upgrade(2), same(p));
    final next = p.upgrade(0);
    expect(next.credits, 500);
    expect(next.upgrade(0), same(next));
    expect(next.level(0), 1);
    expect(next.options()['upgrade'], 1);
    final max = Profile({'credits': 99999, 'upgrade0': 5});
    expect(max.upgrade(0), same(max));
  });
  test('only career results award unlock stars, repeats keep the best', () {
    expect(Profile().settle(result, null).profile.stars, 0);
    final completed = Profile().settle(result, 0).profile;
    expect(completed.stars, 3);
    expect(completed.unlocked(1), true);
    expect(completed.eventOpen(1), true);
    expect(completed.eventOpen(2), false);
    expect(completed.settle({...result, 'position': 5}, 0).profile.stars, 3);
    expect(
      completed
          .patch({'mode': events[1].$2, 'track': events[1].$1})
          .settle(result, 1)
          .profile
          .unlocked(2),
      true,
    );
  });
  test('personal best persists by track and practice earns no credits', () {
    final p = Profile({'mode': 1}).settle(result, null).profile;
    expect(p.best(0), 39.5);
    expect(p.settle(result, null).stars, 1);
    expect(p.best(1), isNull);
    expect(p.settle({...result, 'time': 60}, null).record, isFalse);
    final stored = Profile.parse(jsonEncode(p.values));
    expect(stored.best(0), 39.5);
    expect(
      stored.patch({'mode': 3}).settle(result, null).profile.credits,
      stored.credits,
    );
    expect(lapTime(61.2), '1:01.20');
  });
  test('invalid saves fall back to a playable profile', () {
    for (final raw in [null, 'oops', '{}', '{"car":29}', '{"track":"one"}']) {
      expect(Profile.parse(raw).values, Profile().values);
    }
  });
}
