import 'package:material_ui/material_ui.dart';
import '../services/profile.dart';

const lime = Color(0xffe4ff52),
    ink = Color(0xff100f23),
    muted = Color(0xffc2bdd7),
    ice = Color(0xff66e9ff);
const pane = Color(0xe81d1935), line = Color(0x40ffffff);
const gap = SizedBox(width: 12, height: 12);

enum PageId { home, garage, career, select, settings, loading, race, results }

TextStyle display(double size, [Color color = Colors.white]) =>
    TextStyle(fontFamily: 'Grid', fontSize: size, height: 1, color: color);
TextStyle body(double size, [Color color = Colors.white]) =>
    TextStyle(fontFamily: 'Barlow', fontSize: size, color: color, height: 1.14);
Widget tag(String value, {Color color = muted, double size = 12}) => Text(
  value.toUpperCase(),
  maxLines: 1,
  style: body(size, color).copyWith(letterSpacing: 1.35),
);
Widget heading(String value, double size, {Color color = Colors.white}) =>
    Text(value.toUpperCase(), style: display(size, color), maxLines: 1);
Widget stars(int n) => Row(
  mainAxisSize: MainAxisSize.min,
  children: [
    for (int i = 0; i < 3; i++)
      Icon(Icons.star_rounded, size: 24, color: i < n ? lime : Colors.white24),
  ],
);
Widget panel(
  Widget content, {
  bool active = false,
  EdgeInsets padding = const EdgeInsets.all(14),
}) => DecoratedBox(
  decoration: BoxDecoration(
    color: active ? const Color(0xee35343b) : pane,
    border: Border.all(color: active ? lime : line),
    borderRadius: BorderRadius.circular(9),
  ),
  child: Padding(padding: padding, child: content),
);
Widget action(
  String label,
  VoidCallback? tap, {
  IconData? icon,
  bool primary = false,
  bool selected = false,
  double height = 48,
  double? width,
  String? hint,
}) {
  final col = tap == null
      ? Colors.white38
      : primary
      ? ink
      : selected
      ? lime
      : Colors.white;
  final keyText = hint ?? label;
  return Semantics(
    label: keyText,
    button: true,
    enabled: tap != null,
    excludeSemantics: true,
    child: SizedBox(
      height: height,
      width: width,
      child: Material(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(7),
          side: BorderSide(
            color: primary
                ? Colors.transparent
                : selected
                ? lime
                : line,
          ),
        ),
        color: primary && tap != null
            ? lime
            : selected
            ? const Color(0xf5393940)
            : pane,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: tap,
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: label.isEmpty ? 9 : 15),
            child: Center(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (icon != null)
                      Icon(icon, size: height * .49, color: col),
                    if (icon != null && label.isNotEmpty)
                      const SizedBox(width: 9),
                    if (label.isNotEmpty)
                      heading(
                        label,
                        primary ? height * .56 : height * .465,
                        color: col,
                      ),
                    if (primary && icon == null) ...[
                      const SizedBox(width: 15),
                      Icon(
                        Icons.double_arrow_rounded,
                        color: col,
                        size: height * .47,
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

Widget topBar(Profile p, String title, VoidCallback back) => Row(
  children: [
    action('', back, icon: Icons.arrow_back_rounded, width: 48, hint: 'Back'),
    gap,
    heading(title, 35),
    const Spacer(),
    wallet(p),
  ],
);
Widget wallet(Profile p) => Row(
  mainAxisSize: MainAxisSize.min,
  children: [
    const Icon(Icons.star_rounded, color: lime, size: 23),
    heading(' ${p.stars}', 23),
    const SizedBox(width: 24),
    const Icon(Icons.toll_rounded, size: 21, color: ice),
    heading(' ${p.credits}', 23),
  ],
);
Widget pageFrame(Widget top, Widget content, Widget bottom) => Column(
  children: [
    top,
    gap,
    Expanded(child: content),
    gap,
    bottom,
  ],
);

class Stage extends StatelessWidget {
  const Stage(this.child, {super.key, this.dim = false});
  final Widget child;
  final bool dim;
  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: dim
              ? const [Color(0xfa100b22), Color(0xbf140f29)]
              : const [Color(0xef0a091c), Color(0x3d100d24), Color(0x05161429)],
          stops: dim ? null : const [0, .47, 1],
        ),
      ),
      child: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Color(0xbe100d24),
              Colors.transparent,
              Colors.transparent,
              Color(0xd60e0d23),
            ],
            stops: [0, .27, .66, 1],
          ),
        ),
        child: SafeArea(
          child: LayoutBuilder(
            builder: (context, size) {
              final w = (size.maxWidth / size.maxHeight * 448).clamp(
                790.0,
                1100.0,
              );
              return Center(
                child: FittedBox(
                  fit: BoxFit.contain,
                  child: SizedBox(
                    width: w,
                    height: 448,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 30,
                        vertical: 21,
                      ),
                      child: child,
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}
