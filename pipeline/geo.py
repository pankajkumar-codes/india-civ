import math
COS22 = math.cos(math.radians(22)); LON0, LAT0 = 82.5, 22.0
def project(lon, lat): return ((lon - LON0) * 111.32 * COS22, -(lat - LAT0) * 110.57)
def unproject(x, y): return (x / (111.32 * COS22) + LON0, -y / 110.57 + LAT0)
