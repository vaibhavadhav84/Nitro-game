import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

const names = ['Strada V12', 'Rook GT', 'Arclight R'];
const routes = ['Neon Quay', 'Redline Pass', 'Solstice Bay'];
const modes = ['Classic race', 'Time trial', 'Knockdown', 'Practice'];
const paints = [
  '#ff4938',
  '#00c6ff',
  '#fac529',
  '#a361ff',
  '#cafa39',
  '#e9edf6',
  '#242536',
];
const targets = [37, 41, 45];
const events = [(0, 0), (1, 1), (2, 2), (0, 1), (1, 2), (2, 0)];
const unlocks = [0, 0, 5];
const cars = [
  (speed: 304, accel: 17, handling: 84, nitro: 100, brake: 31),
  (speed: 326, accel: 15, handling: 74, nitro: 115, brake: 34),
  (speed: 348, accel: 19, handling: 92, nitro: 125, brake: 36),
];

String lapTime(num seconds) {
  final ticks = (seconds * 100).round();
  return '${ticks ~/ 6000}:${(ticks ~/ 100 % 60).toString().padLeft(2, "0")}.${(ticks % 100).toString().padLeft(2, "0")}';
}

class Profile {
  Profile([Map<String, dynamic> overrides = const {}])
    : values = Map.unmodifiable({...defaults, ...overrides});
  static const defaults = <String, dynamic>{
    'car': 0,
    'track': 0,
    'mode': 0,
    'credits': 1000,
    'difficulty': 1,
    'control': 0,
    'volume': .72,
    'sensitivity': 1.0,
    'dx': 0.0,
    'dy': 0.0,
    'mirror': false,
    'autoGas': true,
    'low': false,
    'races': 0,
    'paint0': 0,
    'paint1': 1,
    'paint2': 2,
    'upgrade0': 0,
    'upgrade1': 0,
    'upgrade2': 0,
  };
  factory Profile.parse(String? raw) {
    if (raw == null) return Profile();
    try {
      final data = jsonDecode(raw) as Map<String, dynamic>;
      for (final key in defaults.keys) {
        if (data.containsKey(key) &&
            defaults[key].runtimeType != data[key].runtimeType) {
          return Profile();
        }
      }
      for (final key in [
        'car',
        'track',
        'difficulty',
        'control',
        'mode',
        'paint0',
        'paint1',
        'paint2',
      ]) {
        final max = key.startsWith('paint')
            ? paints.length
            : key == 'mode'
            ? 4
            : 3;
        final n = (data[key] ?? defaults[key]) as int;
        if (n < 0 || n >= max) return Profile();
      }
      return Profile(data);
    } on Object {
      return Profile();
    }
  }
  final Map<String, dynamic> values;
  int get car => values['car'];
  int get track => values['track'];
  int get mode => values['mode'];
  int get credits => values['credits'];
  int paint(int id) => values['paint$id'];
  int level(int id) => values['upgrade$id'];
  int price(int id) => 500 * (level(id) + 1);
  int rating(int id) => values['event$id'] ?? 0;
  int get stars =>
      List.generate(events.length, rating).fold(0, (a, b) => a + b);
  bool unlocked(int id) => stars >= unlocks[id];
  bool eventOpen(int id) => id == 0 || rating(id - 1) > 0;
  double? best(int track) => values['best$track'];
  Profile patch(Map<String, dynamic> changes) =>
      Profile({...values, ...changes});
  Profile upgrade(int id) {
    if (!unlocked(id) || level(id) >= 5 || credits < price(id)) return this;
    return patch({'upgrade$id': level(id) + 1, 'credits': credits - price(id)});
  }

  Map<String, dynamic> options({int? preview}) {
    final id = preview ?? car;
    return {
      for (final k in [
        'track',
        'mode',
        'difficulty',
        'control',
        'volume',
        'sensitivity',
        'dx',
        'dy',
        'mirror',
        'autoGas',
        'low',
      ])
        k: values[k],
      'car': id,
      'paint': paints[paint(id)],
      'upgrade': level(id),
    };
  }

  Outcome settle(Map<String, dynamic> result, int? event) {
    final time = (result['time'] as num).toDouble();
    final pos = result['position'] as int;
    final kos = result['knockdowns'] as int;
    final record = mode == 1 && time < (best(track) ?? double.infinity);
    final stars = switch (mode) {
      0 =>
        pos == 1
            ? 3
            : pos <= 3
            ? 2
            : 1,
      1 =>
        time <= targets[track] * .82
            ? 3
            : time <= targets[track]
            ? 2
            : 1,
      2 =>
        kos >= 3
            ? 3
            : kos > 0
            ? 2
            : 1,
      _ => 0,
    };
    final reward = mode == 3
        ? 0
        : 200 + stars * 150 + kos * 100 + (result['tricks'] as int) * 50;
    final updated = patch({
      'credits': credits + reward,
      'races': values['races'] + 1,
      if (record) 'best$track': time,
      if (event != null && stars > rating(event)) 'event$event': stars,
    });
    return Outcome(updated, result, stars, reward, record);
  }
}

class Outcome {
  const Outcome(this.profile, this.data, this.stars, this.reward, this.record);
  final Profile profile;
  final Map<String, dynamic> data;
  final int stars, reward;
  final bool record;
}

const saveKey = 'apex-tide.v1';
final preferences = Provider<SharedPreferences>(
  (ref) => throw StateError('Missing storage'),
);
final profileProvider = NotifierProvider<DriverProfile, Profile>(
  DriverProfile.new,
);

class DriverProfile extends Notifier<Profile> {
  @override
  Profile build() => Profile.parse(ref.read(preferences).getString(saveKey));
  Future<bool> store(Profile next) {
    state = next;
    return ref.read(preferences).setString(saveKey, jsonEncode(next.values));
  }
}
