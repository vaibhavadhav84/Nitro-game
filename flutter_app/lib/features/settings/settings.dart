import 'package:material_ui/material_ui.dart';
import '../../services/profile.dart';
import '../../core/ui.dart';

class Preferences extends StatelessWidget {
  const Preferences(this.p, this.save, this.back, {super.key});
  final Profile p;
  final ValueChanged<Profile> save;
  final VoidCallback back;
  Widget options(String key, List<String> labels) => Row(
    children: [
      for (int i = 0; i < labels.length; i++)
        Expanded(
          child: Padding(
            padding: const EdgeInsets.only(right: 6),
            child: action(
              labels[i],
              () => save(p.patch({key: i})),
              selected: p.values[key] == i,
              height: 41,
            ),
          ),
        ),
    ],
  );
  Widget dial(String name, String key, double low, double high) {
    return SizedBox(
      height: 42,
      child: Row(
        children: [
          SizedBox(width: 118, child: Text(name, style: body(15))),
          Expanded(
            child: Slider(
              value: p.values[key],
              min: low,
              max: high,
              activeColor: lime,
              onChanged: (v) => save(p.patch({key: v})),
            ),
          ),
          SizedBox(
            width: 40,
            child: Text(
              '${(p.values[key] * 100).round()}%',
              style: body(13, ice),
            ),
          ),
        ],
      ),
    );
  }

  Widget toggle(String name, String key) => Row(
    children: [
      Expanded(
        child: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: Alignment.centerLeft,
          child: Text(name, style: body(16)),
        ),
      ),
      Switch(
        value: p.values[key],
        activeTrackColor: lime,
        onChanged: (v) => save(p.patch({key: v})),
      ),
    ],
  );
  @override
  Widget build(BuildContext context) => pageFrame(
    topBar(p, 'Settings', back),
    Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: [
              tag('Steering', color: lime),
              options('control', ['Buttons', 'Tilt', 'Wheel']),
              dial('Sensitivity', 'sensitivity', .3, 2),
              toggle('Auto acceleration', 'autoGas'),
              toggle('Swap control sides', 'mirror'),
              dial('Thumb inset', 'dx', 0, .16),
              dial('Control height', 'dy', 0, .3),
            ],
          ),
        ),
        const VerticalDivider(color: line, width: 54),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: [
              tag('Rivals', color: lime),
              options('difficulty', ['Easy', 'Medium', 'Hard']),
              toggle('Low graphics  /  30 FPS', 'low'),
              dial('Sound', 'volume', 0, 1),
              Text(
                'Steer and brake together to drift. Tap nitro again when the prompt appears for a stronger boost. Steer at takeoff to spin.',
                style: body(15, muted),
              ),
            ],
          ),
        ),
      ],
    ),
    Row(
      children: [
        tag(
          p.values['control'] == 1
              ? 'Tap ZERO in a race to calibrate tilt.'
              : 'Settings save automatically',
          size: 11,
        ),
        const Spacer(),
        action('Done', back, width: 160, height: 44, primary: true),
      ],
    ),
  );
}
