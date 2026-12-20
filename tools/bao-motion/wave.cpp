#include <math.h>
#include <stdio.h>

// Three seconds at 30 fps. Ease into two wrist swings and settle before looping.
int main() {
    auto output = fopen("target/wave.json", "w");
    if (!output) return 1;
    constexpr double pi = 3.141592653589793;
    fputs("[", output);
    for (int frame = 0; frame < 90; ++frame) {
        const double t = frame / 90.0;
        const double envelope = t < .7 ? pow(sin(pi*t/.7), 2) : 0;
        const double wrist = envelope * (.32 * sin(8*pi*t) - .14);
        const double rise = envelope * (5 - 2*cos(8*pi*t));
        fprintf(output, "%s[%f,%f]", frame ? "," : "", wrist, rise);
    }
    fputs("]", output);
    return fclose(output);
}
