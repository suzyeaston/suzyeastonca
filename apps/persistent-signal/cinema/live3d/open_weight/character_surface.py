"""Continuous, neutral character surface controls for the private 3D actor."""
import math

def smooth(a,b,x):
    t=max(0.,min(1.,(x-a)/(b-a)))
    return t*t*(3-2*t)

def garment_coordinates(point, hand_weight):
    """Rest-space garment controls, not per-triangle material assignment.
    Shirt station increases toward wrists; hand influence forces bare skin.
    Torso and lower-body surfaces use continuous neck/waist boundaries.
    """
    x,y,z=point
    ax=abs(x)
    hand=smooth(.08,.65,hand_weight)
    # Some thumbs curl inward in rest pose; never infer hands from x alone.
    arm=smooth(.18,.26,ax)*smooth(.95,1.06,y)
    hand=max(hand, smooth(.155,.19,z)*smooth(.33,.39,ax))
    station=ax+.18*hand
    waist=smooth(.994,1.018,y)
    neck=1-smooth(1.397,1.418,y+.035*max(0,z-.08))
    # Arm extends lower than torso; avoid trousers on the hanging hands.
    shirt=max(smooth(.88,.94,y)*neck*(1-smooth(.27,.35,ax)),arm*neck)*(1-hand)
    trousers=(1-waist)*(1-smooth(.30,.34,ax))*(1-hand)
    return shirt, trousers, station

def skin_pigment(point):
    """Subtle rest-space color, including lip tint and cheek warmth."""
    x,y,z=point
    front=smooth(.104,.151,z)*smooth(1.43,1.47,y)*(1-smooth(1.59,1.63,y))
    # Soft lip contour with tapered ends; not a pasted photograph.
    cy=1.481+.003*min(1,abs(x)/.027)**2
    lip=front*math.exp(-((y-cy)/.0085)**2-(abs(x)/.025)**4)
    cheeks=front*math.exp(-((y-1.517)/.028)**2-((abs(x)-.045)/.020)**2)
    base=(.52,.323,.25);rose=(.43,.155,.145);blush=(.55,.27,.224)
    return tuple((v*(1-.33*cheeks)+b*.33*cheeks)*(1-.72*lip)+r*.72*lip for v,b,r in zip(base,blush,rose))

def iris_surface(center_depth, globe_radius=.01466):
    """Front of globe, iris and pupil (metres). No buried pupil."""
    globe=center_depth+globe_radius
    iris=globe+.00065
    pupil=iris+.0011
    return globe,iris,pupil

def crown_edge(angle):
    """Continuous hairline: off-centre part, temple coverage, low nape."""
    forward=max(0,math.cos(angle))
    return 1.49+.11*forward + .010*math.sin(angle)*forward


def relaxed_hand(point,wrist,side,weight):
    """Gently curl the distal hand in its rest frame, preserving wrist."""
    if weight<=.01:return point
    # Hand rest-frame direction and palm normal derived from the rig's
    # relaxed wrist-to-finger orientation; do not rotate individual wrists.
    u=(.25*side,-.62,.744);norm=math.sqrt(sum(q*q for q in u));u=tuple(q/norm for q in u)
    v=(0.,.768,.640)
    d=tuple(a-b for a,b in zip(point,wrist))
    along=sum(a*b for a,b in zip(d,u))
    bend=smooth(.052,.155,along)*smooth(.1,.95,weight)
    distal=max(0.,along-.05)
    return tuple(p+distal*bend*(.32*n-.07*t) for p,n,t in zip(point,v,u))

def blink_amount(progress):
    """Short natural blinks; never synchronized to the camera or chapters."""
    time=progress*60
    centers=(2.1,6.7,10.55,14.2,18.8,23.15,27.55,31.75,36.8,41.3,44.8,49.65,53.75,58.15)
    return max(0.,max(1-abs(time-c)/.115 for c in centers))


def smile_amount(progress):
    """Small emotional variation, avoiding a permanently fixed grin."""
    beats=(.60,.42,.74,.20,.45,.72,.33,.88,.12,.82,.52,.90)
    u=progress*12
    i=min(11,int(u));f=u-i
    # Smoothly rise, hold and settle each local emotion.
    return .12+beats[i]*smooth(0,.40,f)*(1-smooth(.72,1,f))
