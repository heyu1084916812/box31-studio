// Build the Windows icon from the same three faces as panel/index.html.
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

class IconBuilder
{
    static PointF P(float x, float y) { return new PointF(x, y); }
    static byte[] Box(int size)
    {
        using (var bitmap = new Bitmap(size, size))
        using (var g = Graphics.FromImage(bitmap))
        using (var blue = new SolidBrush(Color.FromArgb(40, 88, 237)))
        using (var navy = new SolidBrush(Color.FromArgb(25, 56, 134)))
        using (var tape = new Pen(Color.White, 2.3f))
        using (var data = new MemoryStream())
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.ScaleTransform(size / 36f, size / 36f);
            g.FillPolygon(blue, new[] { P(2,10), P(18,1), P(34,10), P(18,19) });
            g.FillPolygon(blue, new[] { P(2,12.5f), P(17,21), P(17,35), P(2,26.6f) });
            g.FillPolygon(navy, new[] { P(19,21), P(34,12.5f), P(34,26.6f), P(19,35) });
            g.DrawLines(tape, new[] { P(10,5.4f), P(25.9f,14.5f), P(25.9f,20.9f) });
            bitmap.Save(data, ImageFormat.Png);
            return data.ToArray();
        }
    }
    static void Main()
    {
        int[] sizes = { 16, 24, 32, 48, 64, 128, 256 };
        var contents = new MemoryStream();
        using (var writer = new BinaryWriter(File.Create("Box31.ico")))
        {
            writer.Write((ushort)0); writer.Write((ushort)1); writer.Write((ushort)sizes.Length);
            foreach (var size in sizes)
            {
                byte[] pixels = Box(size);
                writer.Write((byte)size); writer.Write((byte)size); writer.Write((ushort)0);
                writer.Write((ushort)1); writer.Write((ushort)32);
                writer.Write(pixels.Length); writer.Write(6 + 16 * sizes.Length + (int)contents.Length);
                contents.Write(pixels, 0, pixels.Length);
            }
            writer.Write(contents.ToArray());
        }
    }
}
