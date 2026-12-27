package com.slotsync.controller;

import jakarta.servlet.http.HttpServletRequest;

import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;

public final class RequestUtils {
    private RequestUtils() {}

    /**
     * Extracts the client IP without trusting the spoofable leftmost X-Forwarded-For entry.
     * Walks X-Forwarded-For from right to left, skipping private/loopback/CGNAT proxy hops,
     * so Railway's edge-appended client IP is preferred over any client-injected header prefix.
     */
    public static String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String[] parts = forwarded.split(",");
            String fallbackLast = null;
            for (int i = parts.length - 1; i >= 0; i--) {
                String candidate = parts[i].trim();
                if (candidate.isEmpty()) continue;
                if (fallbackLast == null) fallbackLast = candidate;
                if (!isPrivateOrProxyHop(candidate)) {
                    return candidate;
                }
            }
            if (fallbackLast != null) {
                return fallbackLast;
            }
        }
        return request.getRemoteAddr();
    }

    private static boolean isPrivateOrProxyHop(String ip) {
        try {
            InetAddress addr = InetAddress.getByName(ip);
            if (addr.isLoopbackAddress() || addr.isLinkLocalAddress() || addr.isSiteLocalAddress() || addr.isAnyLocalAddress()) {
                return true;
            }
            if (addr instanceof Inet4Address) {
                byte[] b = addr.getAddress();
                int first = b[0] & 0xFF;
                int second = b[1] & 0xFF;
                // RFC 6598 Carrier-Grade NAT (100.64.0.0/10) used by cloud/container meshes including Railway
                if (first == 100 && second >= 64 && second <= 127) {
                    return true;
                }
            }
            if (addr instanceof Inet6Address) {
                byte[] b = addr.getAddress();
                int first = b[0] & 0xFF;
                // Unique local fc00::/7
                if ((first & 0xFE) == 0xFC) {
                    return true;
                }
            }
            return false;
        } catch (Exception ex) {
            return false;
        }
    }
}
