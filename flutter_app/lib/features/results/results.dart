import 'package:material_ui/material_ui.dart';
import '../../services/profile.dart';
import '../../core/ui.dart';

class Results extends StatelessWidget {
  const Results(this.result, this.back, this.restart, {super.key});
  final Outcome result;
  final VoidCallback back, restart;
  @override
  Widget build(BuildContext context) {
    final p = result.profile, data = result.data;
    final headline = switch (p.mode) {
      0 => 'Place ${data['position']} / 6',
      1 => data['time'] <= targets[p.track] ? 'Target beaten' : 'Over time',
      2 => '${data['knockdowns']} knockdowns',
      _ => 'Lap complete',
    };
    return pageFrame(
      topBar(p, 'Results', back),
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Row(
            children: [
              tag('${routes[p.track]}   /   ${modes[p.mode]}', color: ice),
            ],
          ),
          heading(headline, 58, color: lime),
          const SizedBox(height: 7),
          Row(
            children: [
              heading(lapTime(data['time']), 35),
              gap,
              if (result.record) tag('New best', color: lime),
            ],
          ),
          gap,
          tag(
            '${(data['drift'] as num).round()} m drift   /   ${data['tricks']} ${data['tricks'] == 1 ? 'trick' : 'tricks'}',
            color: Colors.white,
          ),
          if (p.mode != 3) ...[
            gap,
            Row(
              children: [
                stars(result.stars),
                gap,
                heading('+${result.reward} CR', 23),
              ],
            ),
          ],
        ],
      ),
      Row(
        children: [
          action('Main menu', back, width: 168, height: 54),
          const Spacer(),
          action('Restart', restart, primary: true, width: 200, height: 58),
        ],
      ),
    );
  }
}
