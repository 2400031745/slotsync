package com.slotsync.security;

import com.slotsync.config.SlotSyncProperties;
import com.slotsync.exception.SlotSyncException;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.util.List;

/**
 * CSRF protection for cookie-authenticated endpoints (/api/auth/refresh, /api/auth/logout).
 * Verifies Origin/Referer (when present) matches configured CORS origins and enforces a
 * custom non-simple header when called cross-site from browsers.
 */
@Component
@RequiredArgsConstructor
public class CsrfOriginGuard {

    private final SlotSyncProperties properties;

    public void verify(HttpServletRequest request) {
        List<String> allowedOrigins = properties.getCors().getAllowedOriginList();
        String origin = request.getHeader("Origin");
        if (origin != null && !origin.isBlank()) {
            boolean allowed = allowedOrigins.stream().anyMatch(o -> o.equalsIgnoreCase(origin.trim()));
            if (!allowed) {
                throw new SlotSyncException(HttpStatus.FORBIDDEN, "Request origin is not permitted.");
            }
        } else {
            String referer = request.getHeader("Referer");
            if (referer != null && !referer.isBlank()) {
                try {
                    URI uri = URI.create(referer);
                    String refOrigin = uri.getScheme() + "://" + uri.getAuthority();
                    boolean allowed = allowedOrigins.stream().anyMatch(o -> o.equalsIgnoreCase(refOrigin));
                    if (!allowed) {
                        throw new SlotSyncException(HttpStatus.FORBIDDEN, "Request referer is not permitted.");
                    }
                } catch (IllegalArgumentException ex) {
                    throw new SlotSyncException(HttpStatus.FORBIDDEN, "Malformed referer header.");
                }
            }
        }

        String requestedWith = request.getHeader("X-Requested-With");
        if (origin != null && !"SlotSync".equals(requestedWith)) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "Missing required security header.");
        }
    }
}
