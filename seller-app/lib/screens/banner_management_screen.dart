import 'dart:convert';
import 'dart:typed_data';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import '../api_config.dart';
import '../services/catalog_cache_service.dart';
import '../services/seller_auth_service.dart';
import '../theme/app_theme.dart';

class BannerManagementScreen extends StatefulWidget {
  const BannerManagementScreen({super.key});

  @override
  State<BannerManagementScreen> createState() => _BannerManagementScreenState();
}

class _BannerManagementScreenState extends State<BannerManagementScreen> {
  final ImagePicker _picker = ImagePicker();
  List<dynamic> _banners = [];
  bool _isLoading = true;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    if (CatalogCacheService.banners.isNotEmpty) {
      _banners = List<dynamic>.from(CatalogCacheService.banners);
      _isLoading = false;
    }
    _fetchBanners();
  }

  Future<void> _fetchBanners() async {
    if (_banners.isEmpty) {
      setState(() {
        _isLoading = true;
        _errorMessage = null;
      });
    } else {
      _errorMessage = null;
    }

    try {
      final response = await http
          .get(Uri.parse('${ApiConfig.baseUrl}/api/banners?all=true'))
          .timeout(const Duration(seconds: 25));

      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        if (mounted) {
          setState(() {
            _banners = data;
            _isLoading = false;
          });
        }
      } else {
        if (mounted) {
          setState(() {
            _errorMessage = 'Failed to load banners (${response.statusCode})';
            _isLoading = false;
          });
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = 'Unable to connect to server. Please try again.';
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _deleteBanner(String id) async {
    final bool? confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Remove banner', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
        content: const Text(
          'This banner will be removed from the customer storefront.',
          style: TextStyle(fontSize: 14, color: AppColors.inkSecondary),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel', style: TextStyle(color: AppColors.inkSecondary)),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.danger,
              foregroundColor: Colors.white,
              elevation: 0,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
            child: const Text('Remove'),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    try {
      final response = await http
          .delete(
            Uri.parse('${ApiConfig.baseUrl}/api/banners/$id'),
            headers: SellerAuthService.authHeaders(),
          )
          .timeout(const Duration(seconds: 20));

      if (response.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (response.statusCode == 200) {
        await _fetchBanners();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Banner removed')),
          );
        }
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Failed to remove banner'),
            backgroundColor: AppColors.danger,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Network error while removing banner'),
            backgroundColor: AppColors.danger,
          ),
        );
      }
    }
  }

  Future<void> _toggleBannerActive(Map<String, dynamic> banner) async {
    final String id = banner['_id']?.toString() ?? '';
    final bool currentActive = banner['active'] != false;
    final bool nextActive = !currentActive;

    try {
      final response = await http
          .put(
            Uri.parse('${ApiConfig.baseUrl}/api/banners/$id'),
            headers: SellerAuthService.authHeaders(json: true),
            body: jsonEncode({'active': nextActive}),
          )
          .timeout(const Duration(seconds: 20));

      if (response.statusCode == 401 && mounted) {
        await SellerAuthService.handleUnauthorized(context);
        return;
      }
      if (response.statusCode == 200) {
        await _fetchBanners();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                nextActive ? 'Banner is now live on storefront' : 'Banner hidden from storefront',
              ),
            ),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Failed to update banner visibility'),
            backgroundColor: AppColors.danger,
          ),
        );
      }
    }
  }

  void _openBannerEditor({Map<String, dynamic>? existingBanner}) {
    final bool isEditing = existingBanner != null;
    final TextEditingController titleController = TextEditingController(
      text: isEditing ? (existingBanner['title']?.toString() ?? '') : '',
    );
    Uint8List? pickedImageBytes;
    String? pickedFileName;
    String? pickedMimeType;
    bool isSaving = false;
    String? formError;

    String formatBytes(int bytes) {
      if (bytes < 1024) return '$bytes B';
      if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
      return '${(bytes / (1024 * 1024)).toStringAsFixed(2)} MB';
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            Future<void> pickImage() async {
              try {
                final XFile? picked = await _picker.pickImage(
                  source: ImageSource.gallery,
                  maxWidth: 1600,
                  imageQuality: 84,
                );
                if (picked != null) {
                  final Uint8List bytes = await picked.readAsBytes();
                  final String lowerName = picked.name.toLowerCase();
                  final String mime = lowerName.endsWith('.png')
                      ? 'image/png'
                      : lowerName.endsWith('.webp')
                          ? 'image/webp'
                          : 'image/jpeg';
                  setModalState(() {
                    pickedImageBytes = bytes;
                    pickedFileName = picked.name;
                    pickedMimeType = mime;
                    formError = null;
                  });
                }
              } catch (e) {
                setModalState(() {
                  formError = 'Could not pick image. Please try again.';
                });
              }
            }

            Future<void> saveBanner() async {
              if (!isEditing && pickedImageBytes == null) {
                setModalState(() {
                  formError = 'Please select a banner image first.';
                });
                return;
              }

              setModalState(() {
                isSaving = true;
                formError = null;
              });

              try {
                String finalImage = isEditing ? (existingBanner['image']?.toString() ?? '') : '';
                String? finalMediaId = isEditing ? existingBanner['mediaId']?.toString() : null;

                if (pickedImageBytes != null) {
                  final uploadUri = Uri.parse('${ApiConfig.baseUrl}/api/upload');
                  final uploadReq = http.MultipartRequest('POST', uploadUri);
                  uploadReq.headers.addAll(SellerAuthService.authHeaders());
                  uploadReq.fields['mediaType'] = 'banner';
                  uploadReq.files.add(
                    http.MultipartFile.fromBytes(
                      'image',
                      pickedImageBytes!,
                      filename: pickedFileName ?? 'banner.jpg',
                    ),
                  );

                  final streamedRes = await uploadReq.send().timeout(const Duration(seconds: 40));
                  final uploadRes = await http.Response.fromStream(streamedRes);

                  if (uploadRes.statusCode == 200 || uploadRes.statusCode == 201) {
                    final uploadData = jsonDecode(uploadRes.body);
                    finalImage = (uploadData['mediaUrl'] ?? uploadData['imageUrl'] ?? '').toString();
                    if (uploadData['mediaId'] != null) {
                      finalMediaId = uploadData['mediaId'].toString();
                    } else if (uploadData['media'] is Map && uploadData['media']['_id'] != null) {
                      finalMediaId = uploadData['media']['_id'].toString();
                    }
                  } else {
                    String errDetail = 'Banner upload failed (${uploadRes.statusCode})';
                    try {
                      final parsed = jsonDecode(uploadRes.body);
                      if (parsed is Map && parsed['message'] != null) {
                        errDetail = parsed['message'].toString();
                      }
                    } catch (_) {}
                    setModalState(() {
                      isSaving = false;
                      formError = errDetail;
                    });
                    return;
                  }
                }

                final Map<String, dynamic> payload = {
                  'title': titleController.text.trim().isEmpty
                      ? 'Store Banner'
                      : titleController.text.trim(),
                  'image': finalImage,
                  if (finalMediaId != null) 'mediaId': finalMediaId,
                  'active': isEditing ? (existingBanner['active'] != false) : true,
                };

                final Uri uri = isEditing
                    ? Uri.parse('${ApiConfig.baseUrl}/api/banners/${existingBanner['_id']}')
                    : Uri.parse('${ApiConfig.baseUrl}/api/banners');

                final response = isEditing
                    ? await http
                        .put(
                          uri,
                          headers: SellerAuthService.authHeaders(json: true),
                          body: jsonEncode(payload),
                        )
                        .timeout(const Duration(seconds: 30))
                    : await http
                        .post(
                          uri,
                          headers: SellerAuthService.authHeaders(json: true),
                          body: jsonEncode(payload),
                        )
                        .timeout(const Duration(seconds: 30));

                if (response.statusCode == 401 && mounted) {
                  if (sheetContext.mounted) Navigator.pop(sheetContext);
                  await SellerAuthService.handleUnauthorized(this.context);
                  return;
                }

                if (response.statusCode == 200 || response.statusCode == 201) {
                  if (sheetContext.mounted) {
                    Navigator.pop(sheetContext);
                  }
                  await _fetchBanners();
                  if (mounted) {
                    ScaffoldMessenger.of(this.context).showSnackBar(
                      SnackBar(content: Text(isEditing ? 'Banner updated' : 'Banner added')),
                    );
                  }
                } else {
                  setModalState(() {
                    isSaving = false;
                    formError = 'Server error (${response.statusCode}). Please try again.';
                  });
                }
              } catch (e) {
                setModalState(() {
                  isSaving = false;
                  formError = 'Failed to save banner. Check your internet connection.';
                });
              }
            }

            return Container(
              decoration: BoxDecoration(
                color: AppColors.navyHeader,
                borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
                border: Border(
                  top: BorderSide(color: AppColors.gold.withValues(alpha: 0.55), width: 1.2),
                ),
              ),
              padding: EdgeInsets.only(
                left: 20,
                right: 20,
                top: 12,
                bottom: MediaQuery.of(context).viewInsets.bottom + 24,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Center(
                      child: Container(
                        width: 36,
                        height: 4,
                        decoration: BoxDecoration(
                          color: AppColors.border,
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          isEditing ? 'Edit Banner' : 'Add Banner',
                          style: const TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w700,
                            color: AppColors.gold,
                          ),
                        ),
                        IconButton(
                          onPressed: () => Navigator.pop(sheetContext),
                          icon: const Icon(Icons.close_rounded, color: AppColors.goldMuted, size: 20),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    GestureDetector(
                      onTap: isSaving ? null : pickImage,
                      child: Container(
                        width: double.infinity,
                        height: 185,
                        decoration: AppTheme.goldBannerDecoration(
                          radius: 14,
                          backgroundColor: AppColors.surface,
                        ),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(12.5),
                          child: pickedImageBytes != null
                              ? Stack(
                                  fit: StackFit.expand,
                                  children: [
                                    Image.memory(pickedImageBytes!, fit: BoxFit.cover),
                                    Positioned(
                                      left: 10,
                                      bottom: 10,
                                      child: _darkBadge(
                                        '${pickedMimeType ?? 'image'} · ${formatBytes(pickedImageBytes!.length)}',
                                      ),
                                    ),
                                    Positioned(
                                      right: 10,
                                      bottom: 10,
                                      child: _darkBadge('Change Photo'),
                                    ),
                                  ],
                                )
                              : isEditing &&
                                      (existingBanner['image']?.toString().isNotEmpty ?? false)
                                  ? Stack(
                                      fit: StackFit.expand,
                                      children: [
                                        _buildBannerImage(existingBanner['image'].toString()),
                                        Positioned(
                                          right: 10,
                                          bottom: 10,
                                          child: _darkBadge('Replace Photo'),
                                        ),
                                      ],
                                    )
                                  : const Column(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      children: [
                                        Icon(
                                          Icons.add_photo_alternate_outlined,
                                          color: AppColors.gold,
                                          size: 30,
                                        ),
                                        SizedBox(height: 8),
                                        Text(
                                          'Tap to select banner photo',
                                          style: TextStyle(
                                            fontWeight: FontWeight.w600,
                                            fontSize: 13,
                                            color: AppColors.ink,
                                          ),
                                        ),
                                        SizedBox(height: 2),
                                        Text(
                                          'Recommended landscape 16:10',
                                          style: TextStyle(fontSize: 11, color: AppColors.inkMuted),
                                        ),
                                      ],
                                    ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: titleController,
                      style: const TextStyle(color: AppColors.ink, fontSize: 14),
                      decoration: AppTheme.inputDecoration(
                        labelText: 'Banner name (optional)',
                        hintText: 'e.g. Festive Collection',
                      ),
                    ),
                    if (formError != null) ...[
                      const SizedBox(height: 10),
                      Text(
                        formError!,
                        style: const TextStyle(
                          color: AppColors.danger,
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                    const SizedBox(height: 18),
                    SizedBox(
                      width: double.infinity,
                      height: 48,
                      child: ElevatedButton(
                        onPressed: isSaving ? null : saveBanner,
                        style: AppTheme.goldButtonStyle(),
                        child: isSaving
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(color: AppColors.onGold, strokeWidth: 2),
                              )
                            : Text(
                                isEditing ? 'Save Changes' : 'Add Banner',
                                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                              ),
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  Widget _darkBadge(String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.72),
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        label,
        style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w500),
      ),
    );
  }

  Widget _buildBannerImage(String imageSource) {
    if (imageSource.startsWith('data:image')) {
      try {
        final int commaIdx = imageSource.indexOf(',');
        if (commaIdx != -1) {
          final Uint8List bytes = base64Decode(imageSource.substring(commaIdx + 1));
          return Image.memory(bytes, fit: BoxFit.cover);
        }
      } catch (_) {}
    }

    final resolvedUrl = resolveMediaUrl(imageSource);

    return CachedNetworkImage(
      imageUrl: resolvedUrl,
      fit: BoxFit.cover,
      fadeInDuration: const Duration(milliseconds: 120),
      placeholder: (context, url) => Container(
        color: AppColors.surfaceSubtle,
        child: const Center(child: CircularProgressIndicator(strokeWidth: 2)),
      ),
      errorWidget: (context, url, error) {
        return Container(
          color: AppColors.surfaceSubtle,
          child: const Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.broken_image_outlined, size: 28, color: AppColors.inkMuted),
                SizedBox(height: 6),
                Text('Image unavailable', style: TextStyle(color: AppColors.inkMuted, fontSize: 12)),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: AppBar(
        backgroundColor: AppColors.navyHeader,
        elevation: 0,
        automaticallyImplyLeading: false,
        title: const Text('Banners'),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: AppColors.gold.withValues(alpha: 0.45)),
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Center(
              child: TextButton.icon(
                onPressed: () => _openBannerEditor(),
                style: TextButton.styleFrom(
                  backgroundColor: AppColors.gold,
                  foregroundColor: AppColors.onGold,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
                icon: const Icon(Icons.add_rounded, size: 17),
                label: const Text(
                  'Add Banner',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
              ),
            ),
          ),
        ],
      ),
      body: RefreshIndicator(
        color: AppColors.gold,
        backgroundColor: AppColors.surface,
        onRefresh: _fetchBanners,
        child: _isLoading
            ? const Center(child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.gold))
            : _errorMessage != null
                ? ListView(
                    padding: const EdgeInsets.all(24),
                    children: [
                      const SizedBox(height: 90),
                      const Icon(Icons.cloud_off_outlined, size: 38, color: AppColors.goldMuted),
                      const SizedBox(height: 12),
                      Text(
                        _errorMessage!,
                        textAlign: TextAlign.center,
                        style: const TextStyle(color: AppColors.inkSecondary, fontSize: 14),
                      ),
                      const SizedBox(height: 16),
                      Center(
                        child: ElevatedButton(
                          onPressed: _fetchBanners,
                          style: AppTheme.goldButtonStyle(),
                          child: const Text('Retry', style: TextStyle(fontWeight: FontWeight.w700)),
                        ),
                      ),
                    ],
                  )
                : _banners.isEmpty
                    ? ListView(
                        padding: const EdgeInsets.all(24),
                        children: [
                          const SizedBox(height: 100),
                          Container(
                            padding: const EdgeInsets.all(28),
                            decoration: AppTheme.goldCardDecoration(radius: 16),
                            child: Column(
                              children: [
                                const Icon(
                                  Icons.view_carousel_outlined,
                                  size: 36,
                                  color: AppColors.gold,
                                ),
                                const SizedBox(height: 12),
                                const Text(
                                  'No banners yet',
                                  style: TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.ink,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                const Text(
                                  'Add banners to showcase offers on your storefront.',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(fontSize: 12, color: AppColors.inkMuted),
                                ),
                                const SizedBox(height: 16),
                                ElevatedButton.icon(
                                  onPressed: () => _openBannerEditor(),
                                  icon: const Icon(Icons.add_rounded, size: 18),
                                  label: const Text('Add Banner', style: TextStyle(fontWeight: FontWeight.w700)),
                                  style: AppTheme.goldButtonStyle(),
                                ),
                              ],
                            ),
                          ),
                        ],
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(16, 18, 16, 140),
                        itemCount: _banners.length,
                        itemBuilder: (context, index) {
                          final Map<String, dynamic> banner =
                              Map<String, dynamic>.from(_banners[index] as Map);
                          final String id = banner['_id']?.toString() ?? '';
                          final String title =
                              (banner['title']?.toString().trim().isNotEmpty ?? false)
                                  ? banner['title'].toString()
                                  : 'Banner ${index + 1}';
                          final String image = banner['image']?.toString() ?? '';
                          final bool isActive = banner['active'] != false;

                          return Container(
                            margin: const EdgeInsets.only(bottom: 18),
                            decoration: AppTheme.goldBannerDecoration(radius: 16),
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(14.5),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  AspectRatio(
                                    aspectRatio: 16 / 10,
                                    child: Stack(
                                      fit: StackFit.expand,
                                      children: [
                                        _buildBannerImage(image),
                                        Positioned(
                                          top: 10,
                                          left: 10,
                                          child: Container(
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 9,
                                              vertical: 4,
                                            ),
                                            decoration: BoxDecoration(
                                              color: AppColors.canvas.withValues(alpha: 0.84),
                                              borderRadius: BorderRadius.circular(6),
                                              border: Border.all(
                                                color: AppColors.gold.withValues(alpha: 0.65),
                                              ),
                                            ),
                                            child: Row(
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                Container(
                                                  width: 6,
                                                  height: 6,
                                                  decoration: BoxDecoration(
                                                    color: isActive
                                                        ? AppColors.success
                                                        : AppColors.inkMuted,
                                                    shape: BoxShape.circle,
                                                  ),
                                                ),
                                                const SizedBox(width: 6),
                                                Text(
                                                  isActive ? 'Live' : 'Hidden',
                                                  style: const TextStyle(
                                                    color: AppColors.goldBright,
                                                    fontSize: 11,
                                                    fontWeight: FontWeight.w600,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Padding(
                                    padding: const EdgeInsets.fromLTRB(14, 8, 6, 8),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            title,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 14,
                                              fontWeight: FontWeight.w700,
                                              color: AppColors.goldBright,
                                            ),
                                          ),
                                        ),
                                        IconButton(
                                          tooltip: isActive ? 'Hide Banner' : 'Show Banner',
                                          onPressed: () => _toggleBannerActive(banner),
                                          icon: Icon(
                                            isActive
                                                ? Icons.visibility_outlined
                                                : Icons.visibility_off_outlined,
                                            size: 20,
                                            color: isActive ? AppColors.gold : AppColors.inkMuted,
                                          ),
                                        ),
                                        IconButton(
                                          tooltip: 'Edit Banner',
                                          onPressed: () => _openBannerEditor(existingBanner: banner),
                                          icon: const Icon(
                                            Icons.edit_outlined,
                                            size: 20,
                                            color: AppColors.goldMuted,
                                          ),
                                        ),
                                        IconButton(
                                          tooltip: 'Remove Banner',
                                          onPressed: () => _deleteBanner(id),
                                          icon: const Icon(
                                            Icons.delete_outline_rounded,
                                            size: 20,
                                            color: AppColors.danger,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
      ),
    );
  }
}
