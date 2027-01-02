"""World-space cinematography for What I Carried, not screen-space motion."""
import math

def _smooth(x):
    x=max(0.,min(1.,x))
    return x*x*(3.-2.*x)

def camera_pose(t):
    """Two uninterrupted orbits with front-facing portrait passages.

    Opening: meet the protagonist. Midpoint: confront her. Ending: return
    to her, not the technology. Radius/elevation/focal length are continuous.
    Camera circles the performer; the set and performer are not rotated to
    fake camera motion.
    """
    if not math.isfinite(t) or not 0 <= t <= 1:
        raise ValueError("progress must be in [0, 1]")
    a=math.tau*2*t
    # At front-facing phases, pull in gradually. Keep the body and location
    # legible through profiles and reverse views. Slow down on the face.
    a -= .30*math.sin(a)
    portrait=max(_smooth(1-abs(t-c)/w) for c,w in ((0,.055),(.5,.065),(1,.065)))
    radius=3.20+.24*math.sin(a/2)**2-1.85*portrait
    z=1.19+.29*portrait+.14*math.sin(a)
    target_z=.80+.58*portrait+.06*math.cos(a)
    lens=43+12*portrait
    return dict(position=(radius*math.sin(a),radius*math.cos(a),z),
                target=(0.,0.,target_z),lens=lens,azimuth=a,actor_yaw=0.)
