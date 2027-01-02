"""Deterministic camera rail for the identity QA pass (all coordinates in metres).

Pure functions for regression tests. Time is normalized; a real camera travels
around the actor. The identity shot pulls away from a portrait to a full figure
and returns to the original composition without cuts, billboards or warps.
"""
import math

def smooth(a,b,t):
    u=max(0,min(1,(t-a)/(b-a)))
    return u*u*(3-2*u)

def shot_pose(phase,shot="orbit"):
    if not math.isfinite(phase) or not 0<=phase<=1:
        raise ValueError("phase must be in [0,1]")
    a=.11+2*math.pi*phase
    if shot=="portrait":
        radius,cy,ty,lens=.99,1.55,1.45,49
    elif shot=="identity":
        wide=smooth(.06,.28,phase)*(1-smooth(.72,.94,phase))
        radius=1.07+1.69*wide;cy=1.53-.32*wide;ty=1.43-.55*wide;lens=45-5*wide
    elif shot=="orbit":
        front=(1+math.cos(2*math.pi*phase))/2
        radius=2.78-.32*front;cy=1.19+.08*front;ty=.88+.09*front;lens=40
    else:raise ValueError("unknown shot")
    return (radius*math.sin(a),cy,radius*math.cos(a)),(0,ty,0),lens
